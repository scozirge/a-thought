using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;
using Fusion;
using Newtonsoft.Json;
using UnityEngine;

namespace FriendLens
{
    [Serializable] public class Save
    {
        public Session session;
        public RoomBook room;
        public Message pending;
    }

    [Serializable] public class Intent
    {
        public string op, nick, code, checkpoint;
        public int value, round, student, turn;
    }

    [Serializable] public sealed class LessonEntry
    {
        public string checkpoint;
        public string[] presets;
        public bool practice, openRoom;
    }

    public sealed class FriendTable : MonoBehaviour
    {
#if UNITY_WEBGL && !UNITY_EDITOR
        [DllImport("__Internal")] static extern void LensDisplay(string json);
        [DllImport("__Internal")] static extern void LensStore(string key, string json);
        [DllImport("__Internal")] static extern void LensForget(string key, int keepCopy);
#else
        static void LensDisplay(string json) { }
        static void LensStore(string key, string json) { PlayerPrefs.SetString(key, json); }
        static void LensForget(string key, int keepCopy) { if (keepCopy == 0) PlayerPrefs.DeleteKey(key); }
#endif
        PhotonRoom wire;
        QuestionBank bank;
        HostClassroom handset;
        ClassroomChannel classroomWire;
        Save save;
        RoundView view;
        readonly Dictionary<PlayerRef, int> peers = new Dictionary<PlayerRef, int>();
        string status = "idle", notice = "";
        int serial, lastSerial;
        float checkAt;
        bool leaving;

        void Awake()
        {
            Application.runInBackground = true;
            Application.targetFrameRate = 30;
#if UNITY_WEBGL && !UNITY_EDITOR
            WebGLInput.captureAllKeyboardInput = false;
#endif
            bank = new QuestionBank(Resources.Load<TextAsset>("questions").text);
        }

        void Connect(Session session)
        {
            if (!wire) SetupConnection();
            wire.Open(session);
        }

        void SetupConnection()
        {
            wire = gameObject.AddComponent<PhotonRoom>();
            wire.Status = (state, message) => {
                if (leaving) return;
                status = state; notice = message;
                if (state == "error" && save?.session.confirmed != true) { save = null; view = null; }
                Paint();
            };
            wire.Ready = Ready;
            wire.Lost = () => {
                peers.Clear();
                lastSerial = 0;
                if (save?.room != null) { save.room.online.Clear(); save.room.online.Add(1); }
            };
            wire.Joined = Joined;
            wire.Left = player => {
                if (leaving || !peers.TryGetValue(player, out var id)) return;
                peers.Remove(player);
                save.room.online.Remove(id);
                Publish();
            };
            wire.Received = Receive;
        }

        void Start() { Paint(); }

        public void OpenHandset(string checkpoint)
        {
            if (save != null || handset != null || classroomWire != null || leaving) return;
            LessonEntry entry = null;
            try { if (!string.IsNullOrWhiteSpace(checkpoint)) entry = JsonConvert.DeserializeObject<LessonEntry>(checkpoint); }
            catch (JsonException) { }
            handset = HostClassroom.Open(bank, entry?.checkpoint ?? checkpoint, entry?.presets, entry?.practice == true);
            if (handset.connection != null || entry?.openRoom == true) OpenClassroomRoom();
            ShowClassroom();
        }

        void OpenClassroomRoom()
        {
            if (classroomWire == null) classroomWire = new ClassroomChannel(gameObject.AddComponent<PhotonRoom>(), handset, bank, ShowClassroom);
            classroomWire.Host();
        }

        public void OpenAudience(string json)
        {
            if (save != null || handset != null || leaving) return;
            if (classroomWire == null) classroomWire = new ClassroomChannel(gameObject.AddComponent<PhotonRoom>(), null, bank, ShowClassroom)
                { ForgetGuest = code => LensStore("guest-v2." + code, "") };
            if (string.IsNullOrEmpty(json)) { classroomWire.Browse(); Paint(); return; }
            try { classroomWire.Join(JsonConvert.DeserializeObject<AudienceJoin>(json)); }
            catch (JsonException) { Paint(); }
        }

        void ShowClassroom()
        {
            if (handset != null)
            {
                LensStore("lesson-v2", JsonConvert.SerializeObject(handset));
            }
            else if (classroomWire?.guest?.session != null)
                LensStore("guest-v2." + classroomWire.guest.session.code, JsonConvert.SerializeObject(classroomWire.guest));
            Paint();
            classroomWire?.Broadcast();
        }

        void Paint()
        {
            if (handset != null || classroomWire != null)
            {
                LensDisplay(JsonConvert.SerializeObject(new {
                    status = "handset", audience = handset == null, handset = handset != null ? handset.View() : classroomWire.view,
                    code = classroomWire?.Code ?? "", linkState = classroomWire?.status ?? "", notice = classroomWire?.notice ?? "",
                    pending = classroomWire?.guest?.pending != null, pendingChoice = classroomWire?.guest?.pending?.choice ?? -1,
                    rooms = classroomWire?.Rooms, directory = classroomWire?.DirectoryState
                }));
                return;
            }
            LensDisplay(JsonConvert.SerializeObject(new {
                status, notice, code = save?.session.code ?? "", host = save?.session.host ?? false,
                nick = save?.session.nick ?? "", pending = save?.pending != null, view,
                questions = bank.Items.Length
            }));
        }

        void Keep()
        {
            if (save?.session.confirmed == true)
                LensStore(save.session.ticket, JsonConvert.SerializeObject(save));
        }

        public void Restore(string json)
        {
            if (save != null || handset != null || classroomWire != null || leaving) return;
            Save stored;
            try { stored = JsonConvert.DeserializeObject<Save>(json); }
            catch (Exception) { stored = null; }
            var s = stored?.session;
            if (s == null || !s.confirmed || !Guid.TryParseExact(s.ticket, "N", out _) || !ValidCode(s.code)
                || !Guid.TryParseExact(s.book, "N", out _)
                || (s.host && (stored.room?.book != s.book || stored.room.seats.FirstOrDefault()?.ticket != s.ticket)))
            { notice = "讀不到上次的房間，請重新加入。"; Paint(); return; }
            save = stored;
            if (s.host)
            {
                stored.room.online = new HashSet<int> { 1 };
                stored.room.RestoreQuestions(bank);
                view = stored.room.View(bank, 1);
                Keep();
            }
            Connect(s);
        }

        static bool ValidCode(string code) => code?.Length == 6 && code.All(c => c >= '0' && c <= '9');
        public void Wake(string unused) { classroomWire?.Wake(); if (wire) { wire.Wake(); checkAt = 0; } }
        public void YieldSeat(string ticket)
        {
            if (save?.session.ticket == ticket) End("這個座位已在另一個分頁開啟。", false, true);
        }

        public void Act(string json)
        {
            Intent input;
            try { input = JsonConvert.DeserializeObject<Intent>(json); } catch (JsonException) { return; }
            if (input == null || leaving) return;
            if (handset != null)
            {
                if (input.op == "open-room") { OpenClassroomRoom(); return; }
                var lesson = handset;
                if (!string.IsNullOrEmpty(input.checkpoint))
                {
                    if (input.round != handset.revision || (input.op != "reset-answers" && input.op != "remove-student")) return;
                    lesson = handset.NewerProgress(bank, input.checkpoint);
                    if (lesson == null) return;
                    input.round = lesson.revision;
                }
                if (!lesson.Act(bank, input)) return;
                if (lesson != handset) { handset = lesson; classroomWire?.SetHostRoom(lesson); }
                ShowClassroom();
                return;
            }
            if (classroomWire != null) { classroomWire.GuestAction(input); return; }
            if (input.op == "leave") { End("", true); return; }
            if (input.op == "create" || input.op == "join")
            {
                if (save != null) return;
                string nick = RoomBook.Name(input.nick);
                if (nick == "") { notice = "請先寫下你的暱稱。"; Paint(); return; }
                bool host = input.op == "create";
                if (!host && !ValidCode(input.code)) { notice = "請輸入六位數字房號。"; Paint(); return; }
                var s = new Session { host = host, nick = nick, ticket = Guid.NewGuid().ToString("N"),
                    code = host ? UnityEngine.Random.Range(100000, 1000000).ToString() : input.code };
                save = new Save { session = s };
                if (host)
                {
                    save.room = new RoomBook();
                    save.room.Arrive(s.ticket, s.nick);
                    s.book = save.room.book;
                }
                Connect(s);
                return;
            }
            if (status != "online" || save == null || view == null || input.round != view.round) return;
            if (input.op == "vote" && !save.session.host)
            {
                if (view.canVote && view.question?.HasChoice(input.value) == true && save.pending == null)
                {
                    save.pending = new Message { type = "vote", book = view.book, round = view.round, choice = input.value };
                    Keep(); Paint(); wire.ToHost(save.pending);
                    checkAt = Time.realtimeSinceStartup + 4;
                }
                return;
            }
            if (!save.session.host)
            {
                if (input.op == "pass" && view.self == view.speaker && view.canVote)
                    wire.ToHost(new Message { type = "pass", book = view.book, round = view.round });
                return;
            }
            var room = save.room;
            bool changed = false;
            switch (input.op)
            {
                case "start": if (room.round == 0 || room.revealed) changed = room.Start(bank, input.value); break;
                case "vote": changed = room.Choose(1, input.round, input.value); break;
                case "pass": if (room.speaker == 1 && view.canVote) changed = room.Start(bank, 1); break;
                case "reveal": changed = room.Reveal(); break;
                case "replace":
                    if (room.round > 0 && !room.revealed && room.eligible.Any(id => !room.online.Contains(id)))
                        changed = room.Start(bank, room.online.Contains(room.speaker) ? room.speaker : room.Next());
                    break;
            }
            if (changed) Publish();
        }

        void Ready()
        {
            if (save == null || leaving) return;
            if (save.session.host)
            {
                save.session.confirmed = true;
                status = "online";
                notice = "";
                Publish();
            }
            else
            {
                wire.ToHost(new Message { type = "sync" });
                checkAt = Time.realtimeSinceStartup + 4;
            }
        }

        void Joined(PlayerRef player, Hello hello)
        {
            var room = save?.room;
            if (room == null || leaving) return;
            if ((!string.IsNullOrEmpty(hello.book) && hello.book != room.book) || hello.ticket == save.session.ticket)
            {
                wire.ToPlayer(player, new Message { type = "expired" });
                return;
            }
            var seat = room.Arrive(hello.ticket, hello.nick);
            foreach (var old in peers.Where(pair => pair.Key != player && pair.Value == seat.id).Select(pair => pair.Key).ToArray())
            {
                peers.Remove(old);
                wire.ToPlayer(old, new Message { type = "replaced" });
            }
            peers[player] = seat.id;
            Publish();
        }

        void Publish()
        {
            Keep();
            view = save.room.View(bank, 1);
            Paint();
            foreach (var pair in peers) SendView(pair.Key, pair.Value);
        }

        void SendView(PlayerRef player, int seat)
        {
            wire.ToPlayer(player, new Message { type = "state", serial = ++serial, view = save.room.View(bank, seat) });
        }

        void Receive(PlayerRef from, Message msg)
        {
            if (leaving || save == null) return;
            if (save.session.host)
            {
                if (!peers.TryGetValue(from, out var seat)) return;
                var room = save.room;
                if (msg.type == "sync") { SendView(from, seat); return; }
                if (msg.book != room.book || msg.round != room.round) { SendView(from, seat); return; }
                bool changed = msg.type == "vote" && room.Choose(seat, msg.round, msg.choice);
                if (msg.type == "pass" && seat == room.speaker && !room.revealed && !room.ballots.ContainsKey(seat))
                    changed = room.Start(bank, seat);
                if (changed) Publish(); else SendView(from, seat);
                return;
            }
            if (msg.type == "closed" || msg.type == "expired" || msg.type == "replaced")
            {
                End(msg.type == "replaced" ? "這個座位已在另一個分頁開啟。" : "這個房間已經結束。", false, msg.type == "replaced");
                return;
            }
            if (msg.type != "state" || msg.view == null || msg.serial <= lastSerial) return;
            if (save.session.confirmed && msg.view.book != save.session.book) return;
            lastSerial = msg.serial;
            view = msg.view;
            status = "online";
            notice = "";
            save.session.book = view.book;
            save.session.confirmed = true;
            if (view.question != null && bank.IndexOf(view.question, view.speakerName) < 0)
            {
                view = null; save.pending = null; notice = QuestionBank.RefreshHost;
                Keep(); Paint(); return;
            }
            var pending = save.pending;
            if (pending != null && (pending.round != view.round || pending.book != view.book || !view.canVote))
                save.pending = null;
            Keep(); Paint();
            if (save.pending != null) wire.ToHost(save.pending);
        }

        void Update()
        {
            classroomWire?.Tick();
            if (save == null || save.session.host || !wire.Running || leaving || Time.realtimeSinceStartup < checkAt) return;
            checkAt = Time.realtimeSinceStartup + 4;
            if (save.pending != null && status == "online") wire.ToHost(save.pending);
            else if (status != "online") wire.ToHost(new Message { type = "sync" });
        }

        void End(string reason, bool manual, bool keepCopy = false)
        {
            if (leaving) return;
            leaving = true;
            status = "leaving"; notice = "正在離開房間…";
            if (save != null) LensForget(save.session.ticket, keepCopy ? 1 : 0);
            Paint();
            if (manual && save?.session.host == true && wire.Running && peers.Count > 0)
            {
                foreach (var peer in peers.Keys) wire.ToPlayer(peer, new Message { type = "closed" });
                StartCoroutine(FlushClose(reason));
                return;
            }
            FinishClose(reason);
        }

        IEnumerator FlushClose(string reason)
        {
            // Keep pumping Fusion until the close notice has had time to reach the other browsers.
            yield return new WaitForSecondsRealtime(.45f);
            FinishClose(reason);
        }

        async void FinishClose(string reason)
        {
            if (wire) await wire.Stop();
            peers.Clear(); save = null; view = null; lastSerial = 0;
            status = "idle"; notice = reason; leaving = false;
            Paint();
        }
    }
}
