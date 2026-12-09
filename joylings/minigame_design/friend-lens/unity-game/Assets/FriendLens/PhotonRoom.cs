using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Fusion;
using Fusion.Matchmaking;
using Fusion.Sockets;
using Newtonsoft.Json;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace FriendLens
{
    [Serializable] public class Session
    {
        public string code, nick, ticket, book;
        public bool host, confirmed, lesson;
    }

    [Serializable] public class Hello
    {
        public string nick, ticket, book;
    }

    [Serializable] public class Message
    {
        public string type, book;
        public int round, choice, serial;
        public RoundView view;
        public ClassroomView classroom;
    }

    public sealed class PhotonRoom : MonoBehaviour, INetworkRunnerCallbacks
    {
        const string Version = "friend-lens-v1";
        const string LessonPrefix = "friend-lens-lesson-";
        public Action<string, string> Status;
        public Action Ready, Lost;
        public Action<PlayerRef, Hello> Joined;
        public Action<PlayerRef> Left;
        public Action<PlayerRef, Message> Received;
        public Action DirectoryChanged;
        public string[] Rooms { get; private set; } = Array.Empty<string>();
        public string DirectoryState { get; private set; } = "";
        public bool Running => runner && runner.IsRunning;
        NetworkRunner runner, lobby;
        CancellationTokenSource lobbyTimeout;
        int lobbyGeneration;
        Session target;
        CancellationTokenSource handshake;
        bool trying, established;
        int generation, failures, sequence;
        float retryAt, handshakeDeadline;

        static Fusion.Photon.Realtime.FusionAppSettings Settings(bool lesson)
        {
            var app = Fusion.Photon.Realtime.PhotonAppSettings.Global.AppSettings.GetCopy();
            app.FixedRegion = "asia";
            app.AppVersion = lesson ? "friend-lens-lesson-v2" : Version;
            return app;
        }

        public async void Browse()
        {
            if (target != null || DirectoryState == "loading") return;
            int attempt = ++lobbyGeneration;
            DirectoryState = "loading"; Rooms = Array.Empty<string>(); DirectoryChanged?.Invoke();
            await CloseLobby();
            if (attempt != lobbyGeneration) return;
            var active = new GameObject("Friend Lens room list").AddComponent<NetworkRunner>();
            lobby = active; active.AddCallbacks(this);
            var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(25));
            lobbyTimeout = timeout;
            try
            {
                var result = await active.JoinSessionLobby(SessionLobby.ClientServer, customAppSettings: Settings(true), cancellationToken: timeout.Token);
                if (attempt != lobbyGeneration || active != lobby) return;
                DirectoryState = result.Ok ? "ready" : "error";
            }
            catch (Exception) { if (attempt == lobbyGeneration) DirectoryState = "error"; }
            finally
            {
                if (lobbyTimeout == timeout) lobbyTimeout = null;
                timeout.Dispose();
                if (attempt == lobbyGeneration)
                {
                    if (DirectoryState == "error") await CloseLobby();
                    if (attempt == lobbyGeneration) DirectoryChanged?.Invoke();
                }
            }
        }

        async Task CloseLobby()
        {
            var active = lobby; lobby = null;
            lobbyTimeout?.Cancel(); lobbyTimeout = null;
            await DisposeRunner(active);
        }

        public async void Open(Session session)
        {
            target = session;
            failures = 0;
            retryAt = 0;
            ++lobbyGeneration;
            if (lobby || DirectoryState != "")
            {
                trying = true; DirectoryState = ""; Rooms = Array.Empty<string>();
                await CloseLobby();
                if (target != session) return;
                trying = false;
            }
            TryConnect();
        }

        void Update()
        {
            if (trying && handshake != null && !handshake.IsCancellationRequested && Time.realtimeSinceStartup >= handshakeDeadline)
                handshake.Cancel();
            if (target != null && !trying && !runner && Time.realtimeSinceStartup >= retryAt) TryConnect();
        }

        public void Wake() { retryAt = 0; }

        public async void ReconnectGuest()
        {
            if (target == null || target.host || !established || trying || !Running) return;
            int attempt = ++generation;
            trying = true; established = false;
            var active = runner; runner = null;
            Lost?.Invoke(); Status?.Invoke("retrying", "正在接回原房間…");
            await DisposeRunner(active);
            if (attempt == generation) { trying = false; retryAt = 0; }
        }

        async void TryConnect()
        {
            if (target == null || trying || runner) return;
            var session = target;
            int attempt = ++generation;
            trying = true;
            established = false;
            Status?.Invoke(session.confirmed ? "retrying" : "connecting", session.confirmed ? "正在接回原房間…" : "正在連線…");
            var active = new GameObject("Friend Lens Photon").AddComponent<NetworkRunner>();
            runner = active;
            active.ProvideInput = false;
            active.AddCallbacks(this);
            var timeout = new CancellationTokenSource();
            handshake = timeout;
            handshakeDeadline = Time.realtimeSinceStartup + 40;
            var reason = ShutdownReason.Error;
            try
            {
                var app = Settings(session.lesson);
                var realtime = new Photon.Realtime.RealtimeClient().SetupForFusion(app);
                NetworkRunner.CloudConnectionLostCurrentMode = NetworkRunner.CloudConnectionLostMode.Disabled;
                var hello = new Hello { nick = session.nick, ticket = session.ticket, book = session.book };
                var result = await active.StartGame(new StartGameArgs {
                    GameMode = session.host ? GameMode.Host : GameMode.Client,
                    SessionName = (session.lesson ? LessonPrefix : "friend-lens-") + session.code, PlayerCount = RoomBook.Capacity,
                    IsVisible = session.lesson, IsOpen = true, EnableClientSessionCreation = false,
                    ConnectionToken = Encoding.UTF8.GetBytes(JsonConvert.SerializeObject(hello)),
                    Config = NetworkProjectConfig.Global, CustomPhotonAppSettings = app, RealtimeClient = realtime,
                    Scene = SceneRef.FromIndex(SceneManager.GetActiveScene().buildIndex),
                    SceneManager = active.gameObject.AddComponent<NetworkSceneManagerDefault>(),
                    StartGameCancellationToken = timeout.Token
                });
                if (attempt != generation) return;
                reason = result.ShutdownReason;
                if (result.Ok && active && active.IsRunning)
                {
                    if (session.host && realtime.CurrentRoom != null) realtime.CurrentRoom.PlayerTtl = 0;
                    established = true;
                    trying = false;
                    failures = 0;
                    Ready?.Invoke();
                    return;
                }
            }
            catch (Exception e) { Debug.LogWarning("Friend Lens handshake: " + e.GetType().Name); }
            finally { if (handshake == timeout) handshake = null; timeout.Dispose(); }
            if (attempt != generation) return;
            runner = null;
            await DisposeRunner(active);
            if (attempt == generation) Retry(reason);
        }

        void Retry(ShutdownReason reason)
        {
            trying = false;
            established = false;
            if (target == null) return;
            Lost?.Invoke();
            if (!target.confirmed && (reason == ShutdownReason.GameIdAlreadyExists || reason == ShutdownReason.ServerInRoom) && target.host && failures < 4)
                target.code = UnityEngine.Random.Range(100000, 1000000).ToString();
            else if (!target.confirmed && !(target.lesson && (reason == ShutdownReason.PhotonCloudTimeout
                || reason == ShutdownReason.OperationTimeout || reason == ShutdownReason.ConnectionTimeout)))
            {
                target = null;
                string message = reason == ShutdownReason.GameNotFound ? "找不到這個房間，請確認六位房號。"
                    : reason == ShutdownReason.GameIsFull ? "這個房間已經坐滿了。"
                    : "連線失敗，請檢查網路後再試一次。";
                Status?.Invoke("error", message);
                return;
            }
            retryAt = Time.realtimeSinceStartup + Mathf.Min(target.lesson ? 10f : 25f, Mathf.Pow(2, Mathf.Min(failures++, 5))) + UnityEngine.Random.value;
            Status?.Invoke("retrying", target.confirmed ? "正在接回原房間…" : "正在重新連線…");
        }

        public async Task Stop()
        {
            ++generation;
            ++lobbyGeneration; DirectoryState = ""; Rooms = Array.Empty<string>();
            target = null;
            established = false;
            trying = false;
            handshake?.Cancel();
            handshake = null;
            var active = runner;
            runner = null;
            await CloseLobby();
            await DisposeRunner(active);
        }

        async Task DisposeRunner(NetworkRunner active)
        {
            if (!active) return;
            active.RemoveCallbacks(this);
            try { await active.Shutdown(); }
            catch (Exception e) { Debug.LogWarning("Friend Lens shutdown: " + e.GetType().Name); }
            if (active) Destroy(active.gameObject);
        }

        public void ToPlayer(PlayerRef player, Message message)
        {
            if (Running && runner.IsServer) runner.SendReliableDataToPlayer(player, Key(), Bytes(message));
        }

        public void ToHost(Message message)
        {
            if (Running && !runner.IsServer) runner.SendReliableDataToServer(Key(), Bytes(message));
        }

        ReliableKey Key() => ReliableKey.FromInts(0x4c454e53, ++sequence, 0, 0);
        static byte[] Bytes(Message message) => Encoding.UTF8.GetBytes(JsonConvert.SerializeObject(message));

        static Hello ReadHello(byte[] token)
        {
            if (token == null || token.Length == 0 || token.Length > 512) return null;
            try
            {
                var hello = JsonConvert.DeserializeObject<Hello>(Encoding.UTF8.GetString(token));
                if (hello == null || !Guid.TryParseExact(hello.ticket, "N", out _) || RoomBook.Name(hello.nick) == "") return null;
                return hello;
            }
            catch (JsonException) { return null; }
        }

        public void Kick(PlayerRef player) { if (Running && runner.IsServer) runner.Disconnect(player); }
        public void OnPlayerJoined(NetworkRunner r, PlayerRef p)
        {
            if (r != runner || !r.IsServer || p == r.LocalPlayer) return;
            var hello = ReadHello(r.GetPlayerConnectionToken(p));
            if (hello == null) { r.Disconnect(p); return; }
            Joined?.Invoke(p, hello);
        }
        public void OnPlayerLeft(NetworkRunner r, PlayerRef p) { if (r == runner && r.IsServer) Left?.Invoke(p); }
        public void OnConnectRequest(NetworkRunner r, NetworkRunnerCallbackArgs.ConnectRequest request, byte[] token)
        {
            if (r == runner && ReadHello(token) != null) request.Accept(); else request.Refuse();
        }
        public void OnReliableDataReceived(NetworkRunner r, PlayerRef from, ReliableKey key, ReadOnlySpan<byte> data)
        {
            if (r != runner || data.Length == 0 || data.Length > (r.IsServer ? 1024 : 32768)) return;
            Message message;
            try { message = JsonConvert.DeserializeObject<Message>(Encoding.UTF8.GetString(data.ToArray())); }
            catch (JsonException) { return; }
            if (message != null) Received?.Invoke(from, message);
        }
        public void OnShutdown(NetworkRunner r, ShutdownReason reason)
        {
            if (r == lobby)
            {
                lobby = null; Rooms = Array.Empty<string>(); DirectoryState = "error";
                r.RemoveCallbacks(this); Destroy(r.gameObject); DirectoryChanged?.Invoke(); return;
            }
            if (r != runner || !established) return;
            runner = null;
            r.RemoveCallbacks(this);
            if (r) Destroy(r.gameObject);
            Retry(reason);
        }
        public void OnConnectedToServer(NetworkRunner r) { }
        public void OnDisconnectedFromServer(NetworkRunner r, NetDisconnectReason reason) { }
        public void OnConnectFailed(NetworkRunner r, NetAddress a, NetConnectFailedReason reason) { }
        public void OnSessionListUpdated(NetworkRunner r, List<SessionInfo> sessions)
        {
            if (r != lobby) return;
            Rooms = sessions.Where(s => s.IsVisible && s.IsOpen && s.PlayerCount < s.MaxPlayers && s.Name.StartsWith(LessonPrefix, StringComparison.Ordinal))
                .Select(s => s.Name.Substring(LessonPrefix.Length)).Where(code => code.Length == 6 && code.All(c => c >= '0' && c <= '9'))
                .Distinct().OrderBy(code => code).ToArray();
            DirectoryChanged?.Invoke();
        }
        public void OnInput(NetworkRunner r, NetworkInput input) { }
        public void OnInputMissing(NetworkRunner r, PlayerRef p, NetworkInput input) { }
        public void OnCustomAuthenticationResponse(NetworkRunner r, Dictionary<string, object> data) { }
        public void OnHostMigration(NetworkRunner r, HostMigrationToken token) { }
        public void OnReliableDataProgress(NetworkRunner r, PlayerRef p, ReliableKey key, float progress) { }
        public void OnSceneLoadDone(NetworkRunner r) { }
        public void OnSceneLoadStart(NetworkRunner r) { }
        public void OnObjectEnterAOI(NetworkRunner r, NetworkObject obj, PlayerRef p) { }
        public void OnObjectExitAOI(NetworkRunner r, NetworkObject obj, PlayerRef p) { }
    }
}
