using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Fusion;
using Fusion.Matchmaking;
using Fusion.Sockets;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace Island
{
    // 只有房主推進對戰。加入者只能交出起點和終點，身分由 Fusion 的連線決定。
    public sealed class IslandLink : MonoBehaviour, INetworkRunnerCallbacks
    {
        // 快照只傳人數和據點狀態，地圖座標不同的版本要分開配對。
        const string Version="little-strategy-v3", Prefix="island-";
        const byte Hello=1, Move=2, Goodbye=3;
        static readonly byte[] Ticket = {0x49,0x53,0x4c,3};
        public enum Phase { Off, Searching, Rooms, Joining, Joined, Error }
        public Phase State { get; private set; }
        public string Notice { get; private set; }
        public int[] Rooms { get; private set; } = Array.Empty<int>();
        public int Code { get; private set; }
        public int Seat { get; private set; }
        public Match Match { get; private set; }
        public bool Host => Seat==1;
        public Action Changed;
        public Action Snapshot;
        readonly Dictionary<PlayerRef,int> seats=new Dictionary<PlayerRef,int>();
        readonly List<PlayerRef> departed=new List<PlayerRef>();
        NetworkRunner runner;
        CancellationTokenSource cancel;
        int epoch, message, serial, order;
        float deadline, helloAt, broadcastAt, rosterAt;
        Task closing=Task.CompletedTask;

        static Fusion.Photon.Realtime.FusionAppSettings Settings()
        {
            var app=Fusion.Photon.Realtime.PhotonAppSettings.Global.AppSettings.GetCopy();
            app.FixedRegion="asia";
            app.AppVersion=Version;
            return app;
        }

        void Change(Phase phase,string notice="")
        {
            State=phase;
            Notice=notice;
            Changed?.Invoke();
        }

        async Task DisposeRunner(NetworkRunner r, bool announce)
        {
            if (!r) return;
            // 在連線仍有效時送出離房訊息，留幾個網路更新週期讓房主處理。
            if (announce && r.IsRunning)
            {
                try
                {
                    r.SendReliableDataToServer(Key(),new[]{Goodbye});
                    float until=Time.realtimeSinceStartup+.45f;
                    while(r && r.IsRunning && Time.realtimeSinceStartup<until) await Task.Yield();
                }
                catch (InvalidOperationException) { /* 連線已關閉 */ }
            }
            if(!r) return;
            try { await r.Shutdown(); }
            catch (Exception e) { Debug.LogWarning("Room shutdown: "+e.GetType().Name); }
            if(r) Destroy(r.gameObject);
        }

        void ResetLink(bool announce=false)
        {
            epoch++;
            var active=runner;
            runner=null;
            if(active) active.RemoveCallbacks(this);
            cancel?.Cancel();
            cancel=null;
            if(active) closing=DisposeRunner(active,announce);
            Seat=Code=0;
            seats.Clear();
            Rooms=Array.Empty<int>();
            Match=null;
        }

        public void Leave()
        {
            ResetLink(State==Phase.Joined && !Host);
            Change(Phase.Off);
        }

        void Error(string notice)
        {
            ResetLink();
            Change(Phase.Error,notice);
        }

        public void Browse() => Connect(false,0);
        public void CreateRoom() => Connect(true,UnityEngine.Random.Range(1000,10000));
        public void JoinRoom(int code) => Connect(false,code);

        async void Connect(bool host,int code)
        {
            ResetLink();
            int attempt=epoch;
            Code=code;
            Change(code==0?Phase.Searching:Phase.Joining);
            deadline=Time.realtimeSinceStartup+40;
            await closing;
            if (epoch!=attempt) return;
            var r=new GameObject("Little Strategy Room").AddComponent<NetworkRunner>();
            runner=r;
            r.ProvideInput=false;
            r.AddCallbacks(this);
            using var timeout=new CancellationTokenSource();
            cancel=timeout;
            try
            {
                var settings=Settings();
                NetworkRunner.CloudConnectionLostCurrentMode=NetworkRunner.CloudConnectionLostMode.Disabled;
                if(code==0)
                {
                    var lobby=await r.JoinSessionLobby(SessionLobby.ClientServer,customAppSettings:settings,cancellationToken:timeout.Token);
                    if (epoch!=attempt) return;
                    if (!lobby.Ok) Error("連線失敗");
                    else Change(Phase.Rooms);
                    return;
                }
                var realtime=new Photon.Realtime.RealtimeClient().SetupForFusion(settings);
                Match=new Match();
                var result=await r.StartGame(new StartGameArgs {
                    GameMode=host?GameMode.Host:GameMode.Client,
                    SessionName=Prefix+code, PlayerCount=Match.Capacity,
                    EnableClientSessionCreation=false,IsVisible=true,IsOpen=true,
                    ConnectionToken=Ticket,Config=NetworkProjectConfig.Global,
                    CustomPhotonAppSettings=settings,RealtimeClient=realtime,
                    Scene=SceneRef.FromIndex(SceneManager.GetActiveScene().buildIndex),
                    SceneManager=r.gameObject.AddComponent<NetworkSceneManagerDefault>(),
                    StartGameCancellationToken=timeout.Token
                });
                if (epoch!=attempt) return;
                if (!result.Ok || !r || !r.IsRunning)
                {
                    Error(result.ShutdownReason switch
                    {
                        ShutdownReason.GameIsFull => "房間已滿",
                        ShutdownReason.GameNotFound => "找不到房間",
                        ShutdownReason.GameClosed => "已經開始",
                        _ => "連線失敗"
                    });
                    return;
                }
                if(host)
                {
                    if(realtime.CurrentRoom!=null) realtime.CurrentRoom.PlayerTtl=0;
                    Seat=1;
                    Change(Phase.Joined);
                    Broadcast();
                }
                else
                {
                    deadline=Time.realtimeSinceStartup+18;
                    SayHello();
                }
            }
            catch(Exception ex)
            {
                if(attempt!=epoch) return;
                Debug.LogWarning("Little Strategy: "+ex.GetType().Name);
                Error("連線失敗");
            }
            finally { if(cancel==timeout) cancel=null; }
        }

        void SayHello()
        {
            runner.SendReliableDataToServer(Key(),new[]{Hello});
            helloAt=Time.unscaledTime+1.5f;
        }

        void Update()
        {
            if (State==Phase.Searching || State==Phase.Joining)
            {
                if (Time.realtimeSinceStartup>deadline) { Error("連線失敗"); return; }
                if (State==Phase.Joining && cancel==null && runner && runner.IsRunning && !runner.IsServer &&
                    Time.unscaledTime>=helloAt) SayHello();
            }
            if (State!=Phase.Joined || !Host || !runner || !runner.IsRunning) return;
            if (Time.unscaledTime>=rosterAt)
            {
                // 同一幀多人退出時，以目前仍在模擬中的玩家補核回呼名單。
                rosterAt=Time.unscaledTime+1;
                departed.Clear();
                foreach(var player in seats.Keys)
                    if(!runner.IsPlayerValid(player)) departed.Add(player);
                foreach(var player in departed) RemovePlayer(player);
            }
            if (Time.unscaledTime>=broadcastAt) Broadcast();
        }

        ReliableKey Key() => ReliableKey.FromInts(0x49534c44,++message,0,0);
        public bool StartRound()
        {
            if(!Host || State!=Phase.Joined || !Match.Start()) return false;
            runner.SessionInfo.IsOpen=false;
            Broadcast();
            Changed?.Invoke();
            return true;
        }

        public void Rematch()
        {
            if(!Host || State!=Phase.Joined || !Match.Finished) return;
            Match.Return();
            runner.SessionInfo.IsOpen=true;
            Broadcast();
            Changed?.Invoke();
        }

        public bool Send(int from,int to)
        {
            if(State!=Phase.Joined || Match.Waiting || Match.Finished || !runner || !runner.IsRunning) return false;
            if(Host)
            {
                if(!Match.Order(Seat,Match.Round,++order,from,to)) return false;
                Broadcast();
                return true;
            }
            if(!Match.PredictOrder(Seat,++order,from,to)) return false;
            var data=new byte[11];
            data[0]=Move;
            BitConverter.GetBytes(Match.Round).CopyTo(data,1);
            BitConverter.GetBytes(order).CopyTo(data,5);
            data[9]=(byte)from;
            data[10]=(byte)to;
            runner.SendReliableDataToServer(Key(),data);
            return true;
        }

        public void Broadcast()
        {
            if (!Host || !runner || !runner.IsRunning) return;
            broadcastAt=Time.unscaledTime+(Match.Waiting || Match.Finished ? 2f : .15f);
            serial++;
            foreach (var pair in seats)
                if(runner.IsPlayerValid(pair.Key))
                    runner.SendReliableDataToPlayer(pair.Key,Key(),Match.Frame(serial,pair.Value));
        }

        public void OnReliableDataReceived(NetworkRunner r,PlayerRef from,ReliableKey key,ReadOnlySpan<byte> data)
        {
            if (r!=runner || Match==null || data.Length==0 || data.Length>8192) return;
            if (r.IsServer)
            {
                if (!Host || from==r.LocalPlayer) return;
                if(data.Length==1 && data[0]==Goodbye)
                {
                    RemovePlayer(from);
                    return;
                }
                if(data.Length==1 && data[0]==Hello)
                {
                    if(!seats.ContainsKey(from))
                    {
                        int seat=Match.Join();
                        if(seat==0) { r.Disconnect(from); return; }
                        seats.Add(from,seat);
                        Changed?.Invoke();
                    }
                    Broadcast();
                }
                else if(data.Length==11 && data[0]==Move && seats.TryGetValue(from,out int slot) &&
                    Match.Order(slot, BitConverter.ToInt32(data.Slice(1,4)),BitConverter.ToInt32(data.Slice(5,4)),data[9],data[10]))
                {
                    Snapshot?.Invoke();
                    broadcastAt=0;
                }
                return;
            }
            bool waiting=Match.Waiting,finished=Match.Finished;
            int previous=Match.Members,round=Match.Round;
            int assigned=Match.ReadFrame(data.ToArray());
            if(assigned==0) return;
            Seat=assigned;
            if(State!=Phase.Joined || waiting!=Match.Waiting || finished!=Match.Finished ||
                previous!=Match.Members || round!=Match.Round) Change(Phase.Joined);
            Snapshot?.Invoke();
        }

        public void OnConnectRequest(NetworkRunner r,NetworkRunnerCallbackArgs.ConnectRequest request,byte[] token)
        {
            if(r==runner && Host && Match.Waiting && Match.Size<Match.Capacity && token!=null && token.SequenceEqual(Ticket))
                request.Accept();
            else request.Refuse();
        }
        public void OnPlayerLeft(NetworkRunner r,PlayerRef player)
        {
            if(r==runner && Host) RemovePlayer(player);
        }

        void RemovePlayer(PlayerRef player)
        {
            if(!seats.TryGetValue(player,out int seat)) return;
            seats.Remove(player);
            Match.Leave(seat);
            broadcastAt=0;
            Changed?.Invoke();
        }

        public void OnSessionListUpdated(NetworkRunner r,List<SessionInfo> sessions)
        {
            if(r!=runner || (State!=Phase.Searching && State!=Phase.Rooms)) return;
            Rooms=sessions.Where(s=>s.IsOpen && s.IsVisible && s.PlayerCount<s.MaxPlayers &&
                    s.Name.StartsWith(Prefix,StringComparison.Ordinal))
                .Select(s=>int.TryParse(s.Name.Substring(Prefix.Length),out int code)?code:0)
                .Where(code=>code>=1000 && code<10000).Distinct().OrderBy(code=>code).ToArray();
            Changed?.Invoke();
        }
        public void OnShutdown(NetworkRunner r,ShutdownReason reason)
        {
            if (r!=runner || State==Phase.Joining || State==Phase.Searching) return;
            r.RemoveCallbacks(this);
            runner=null;
            if(r) Destroy(r.gameObject);
            Error(!Host && State==Phase.Joined?"房間已關閉":"連線中斷");
        }
        public void OnPlayerJoined(NetworkRunner r,PlayerRef p) { }
        public void OnConnectedToServer(NetworkRunner r) { }
        public void OnDisconnectedFromServer(NetworkRunner r, NetDisconnectReason reason) { }
        public void OnConnectFailed(NetworkRunner r, NetAddress a, NetConnectFailedReason reason) { }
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
