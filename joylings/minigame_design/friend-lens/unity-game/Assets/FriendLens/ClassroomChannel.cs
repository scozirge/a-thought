using System;
using System.Collections.Generic;
using System.Linq;
using Fusion;
using UnityEngine;

namespace FriendLens
{
    [Serializable] public sealed class AudienceSeat { public Session session; public Message pending; }
    [Serializable] public sealed class AudienceJoin { public string code; public AudienceSeat saved; }

    // The phone keeps the lesson and the seat-to-name mapping. Each computer receives only its own view.
    public sealed class ClassroomChannel
    {
        readonly PhotonRoom wire;
        readonly HostClassroom room;
        readonly QuestionBank bank;
        readonly Action changed;
        readonly Dictionary<PlayerRef,string> peers = new Dictionary<PlayerRef,string>();
        public AudienceSeat guest;
        public ClassroomView view;
        public string status = "", notice = "";
        public string[] Rooms => wire.Rooms;
        public string DirectoryState => wire.DirectoryState;
        public string Code => room?.connection?.code ?? guest?.session?.code ?? "";
        int serial, lastSerial;
        float retryAt, syncAt;
        bool closed;

        public ClassroomChannel(PhotonRoom wire, HostClassroom room, QuestionBank bank, Action changed)
        {
            this.wire = wire; this.room = room; this.bank = bank; this.changed = changed;
            wire.DirectoryChanged = changed;
            wire.Status = (state, message) => {
                if (closed) return;
                status = state; notice = message;
                if (state == "error" && room?.connection != null && !room.connection.confirmed) room.connection = null;
                changed();
                if (state == "error" && room == null && guest?.session.confirmed != true) wire.Browse();
            };
            wire.Ready = () => {
                if (closed) return;
                if (room != null) { room.connection.confirmed = true; status = "online"; notice = ""; changed(); }
                else wire.ToHost(new Message { type = "sync" });
            };
            wire.Lost = () => { peers.Clear(); lastSerial = 0; };
            wire.Joined = Joined;
            wire.Left = p => { if (peers.Remove(p)) changed(); };
            wire.Received = Receive;
        }

        public void Host()
        {
            if (room == null || (status != "" && status != "error")) return;
            if (room.connection == null)
                room.connection = new Session { host = true, lesson = true, nick = "房主", book = room.book,
                    ticket = Guid.NewGuid().ToString("N"), code = UnityEngine.Random.Range(100000,1000000).ToString() };
            wire.Open(room.connection);
        }

        public void Join(AudienceJoin input)
        {
            if (room != null || (status != "" && status != "error") || input?.code?.Length != 6
                || !input.code.All(c => c >= '0' && c <= '9')) return;
            var old = input.saved?.session;
            guest = old != null && old.lesson && !old.host && old.code == input.code && Guid.TryParseExact(old.ticket, "N", out _)
                ? input.saved : new AudienceSeat { session = new Session { code = input.code, nick = "台下", lesson = true, ticket = Guid.NewGuid().ToString("N") } };
            closed = false; lastSerial = 0; view = null; status = "connecting"; notice = "正在加入房間…";
            changed(); wire.Open(guest.session);
        }

        public void Browse()
        {
            if (room != null || (status != "" && status != "error")) return;
            closed = false;
            wire.Browse();
        }

        public void MarkPresent()
        {
            if (room == null) return;
            foreach (var ticket in peers.Values)
                if (room.bindings.TryGetValue(ticket, out int id)) room.students[id].attended = true;
        }

        int Bound(string ticket) => room.bindings.TryGetValue(ticket, out int id) ? id : -1;
        bool Occupied(int id, string ticket) => peers.Values.Any(other => other != ticket && Bound(other) == id);

        void Joined(PlayerRef player, Hello hello)
        {
            if (room == null) return;
            if ((!string.IsNullOrEmpty(hello.book) && hello.book != room.book) || hello.ticket == room.connection.ticket)
            { wire.ToPlayer(player, new Message { type = "expired" }); return; }
            foreach (var old in peers.Where(p => p.Key != player && p.Value == hello.ticket).Select(p => p.Key).ToArray())
            {
                peers.Remove(old); wire.ToPlayer(old, new Message { type = "replaced" });
            }
            peers[player] = hello.ticket;
            changed();
        }

        void SendView(PlayerRef player, string ticket)
        {
            var state = room.View(Bound(ticket), false);
            if (state.phase == "pick")
                state.waiting = Enumerable.Range(0, room.students.Count).Where(i => !Occupied(i, ticket)).ToArray();
            wire.ToPlayer(player, new Message { type = "lesson", serial = ++serial, book = room.book, classroom = state });
        }

        public void Broadcast()
        {
            if (room != null && wire.Running)
                foreach (var pair in peers) SendView(pair.Key, pair.Value);
        }

        void Receive(PlayerRef player, Message message)
        {
            if (closed) return;
            if (room != null)
            {
                if (!peers.TryGetValue(player, out var ticket)) return;
                int id = Bound(ticket);
                if (message.book == room.book && message.type == "bind" && message.round == room.turn && id < 0 && message.choice >= 0
                    && message.choice < room.students.Count && !Occupied(message.choice, ticket))
                {
                    // A disconnected computer may be replaced. The student's votes remain keyed by the roster ID.
                    foreach (var old in room.bindings.Where(p => p.Value == message.choice).Select(p => p.Key).ToArray()) room.bindings.Remove(old);
                    room.bindings[ticket] = message.choice;
                    changed(); return;
                }
                if (message.book == room.book && message.type == "ballot" && room.Vote(id, message.round, message.choice))
                { changed(); return; }
                SendView(player, ticket);
                return;
            }
            if (guest == null) return;
            if (message.type == "replaced" || message.type == "expired")
            {
                closed = true; status = "error"; notice = message.type == "replaced" ? "這個座位已在另一個分頁開啟。" : "這個房間已結束。";
                guest = null; view = null; _ = wire.Stop(); changed(); return;
            }
            if (message.type != "lesson" || message.classroom == null || message.serial <= lastSerial ||
                (guest.session.confirmed && guest.session.book != message.book)) return;
            lastSerial = message.serial;
            syncAt = Time.realtimeSinceStartup + 30;
            guest.session.confirmed = true; guest.session.book = message.book;
            view = message.classroom; status = "online"; notice = "";
            if (view.question != null && bank.IndexOf(view.question, view.name) < 0)
            {
                view = null; guest.pending = null; notice = QuestionBank.RefreshHost;
                changed(); return;
            }
            var pending = guest.pending;
            if (pending != null && (pending.book != message.book || pending.round != view.turn ||
                (pending.type == "bind" ? view.self >= 0 || view.phase != "pick" || view.waiting == null || !view.waiting.Contains(pending.choice)
                 : !view.canVote))) guest.pending = null;
            changed();
            if (guest.pending != null) wire.ToHost(guest.pending);
        }

        public void GuestAction(Intent input)
        {
            if (room != null || view == null || guest == null || closed || guest.pending != null || status != "online") return;
            if (input.op == "bind")
            {
                if (view.phase != "pick" || view.waiting == null || !view.waiting.Contains(input.value)) return;
            }
            else if (input.op != "ballot" || !view.canVote || input.turn != view.turn || view.question?.HasChoice(input.value) != true) return;
            guest.pending = new Message { type = input.op, book = guest.session.book, round = view.turn, choice = input.value };
            retryAt = Time.realtimeSinceStartup + 3;
            changed(); wire.ToHost(guest.pending);
        }

        public void Wake() { wire.Wake(); retryAt = 0; syncAt = 0; }
        public void Tick()
        {
            if (guest == null || closed || !wire.Running || Time.realtimeSinceStartup < retryAt) return;
            float now = Time.realtimeSinceStartup;
            retryAt = now + 4;
            if (guest.pending != null && status == "online") wire.ToHost(guest.pending);
            else if (status != "online" || now >= syncAt)
            {
                // Also refresh a quiet room after a tab resumes without a transport disconnect.
                syncAt = now + 30;
                wire.ToHost(new Message { type = "sync" });
            }
        }
    }
}
