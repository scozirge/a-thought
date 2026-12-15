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
    // 只有房主推進對戰。加入者提出選角或派兵請求，身分由 Fusion 的連線決定。
    public sealed class IslandLink : MonoBehaviour, INetworkRunnerCallbacks
    {
        // 選角快照與舊版不相容，分開配對避免同一局出現不同隊色。
        const string Version="little-strategy-v5", Prefix="island-";
        const byte Hello=1, Move=2, Goodbye=3, Pick=4;
        // 每次新入房隨機產生一把鑰匙，僅在此次連線及續接時使用。
        Guid key;
        readonly Guid[] keys=new Guid[Match.Capacity+1];
        readonly int[] lastPick=new int[Match.Capacity+1];
        readonly float[] heldUntil=new float[Match.Capacity+1];
        public enum Phase { Off, Searching, Rooms, Joining, Joined, Error }
        public Phase State { get; private set; }
        public string Notice { get; private set; }
        public int[] Rooms { get; private set; } = Array.Empty<int>();
        public int Code { get; private set; }
        public int Seat { get; private set; }
        public Match Match { get; private set; }
        public bool Host => Seat==1;
        public bool Recovering { get; private set; }
        public bool CanStart => Host && !Recovering && Match.Waiting && Match.Size>=2 && Match.Picked==Match.Size && seats.Count==Match.Size-1;
        public Action Changed;
        public Action Snapshot;
        readonly Dictionary<PlayerRef,int> seats=new Dictionary<PlayerRef,int>();
        readonly List<PlayerRef> departed=new List<PlayerRef>();
        NetworkRunner runner;
        CancellationTokenSource cancel;
        int epoch, message, serial, order;
        float deadline, helloAt, broadcastAt, rosterAt;
        float lastFrameAt, recoveryUntil, refreshAt;
        bool cloudLost, refreshRequested;
        const float StaleAfter=6f, RecoveryLimit=45f;
        bool restoring;
        float retryAt, cloudDeadline;
        int retries;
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
                    if (r.IsServer)
                    {
                        foreach(var p in seats.Keys)
                            if(r.IsPlayerValid(p)) r.SendReliableDataToPlayer(p,Key(),new[]{Goodbye});
                    }
                    else r.SendReliableDataToServer(Key(),new[]{Goodbye});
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

        void DropTransport(bool announce=false)
        {
            epoch++;
            NetworkRunner.CloudConnectionLost-=OnCloudLost;
            cloudLost=refreshRequested=false;
            refreshAt=0;
            var active=runner;
            runner=null;
            if(active) active.RemoveCallbacks(this);
            cancel?.Cancel();
            cancel=null;
            if(active) closing=DisposeRunner(active,announce);
            seats.Clear();
        }

        void ResetLink(bool announce=false)
        {
            DropTransport(announce);
            Seat=Code=0;
            key=Guid.Empty;
            Array.Clear(keys,0,keys.Length);
            Array.Clear(lastPick,0,lastPick.Length);
            Array.Clear(heldUntil,0,heldUntil.Length);
            retryAt=retries=0;
            Recovering=restoring=false;
            Rooms=Array.Empty<int>();
            Match=null;
        }

        public void Leave()
        {
            ResetLink(State==Phase.Joined);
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

        // 連線層已關閉時，保留原本的 Match、回合、座位與指令序號，只換掉 NetworkRunner。
        void Retry()
        {
            SetRecovery(true);
            if(Host)
            {
                foreach(var s in seats.Values) heldUntil[s]=Time.realtimeSinceStartup+RecoveryLimit;
            }
            DropTransport();
            restoring=true;
            float delay=Mathf.Min(5f,(Host ? .6f : 1.5f)+retries);
            // 滿房時先等舊連線失效。房主恢復後，依座位錯開重新連入的時間。
            if(!Host && Match.Size==Match.Capacity && retries==0)
                delay=(float)NetworkProjectConfig.Global.Network.ConnectionTimeout+.15f*Seat;
            retries++;
            retryAt=Time.realtimeSinceStartup+delay;
        }

        byte[] Ticket(bool resume)
        {
            var ticket=new byte[17];
            ticket[0]=(byte)(resume?1:0);
            key.ToByteArray().CopyTo(ticket,1);
            return ticket;
        }

        async void Connect(bool host,int code,bool resume=false)
        {
            if(!resume)
            {
                ResetLink();
                key=Guid.NewGuid();
                Code=code;
                Change(code==0?Phase.Searching:Phase.Joining);
            }
            int attempt=epoch;
            deadline=Time.realtimeSinceStartup+(resume?12:40);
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
                // 原房短暫重連，保留四位數房號與當局進度。
                NetworkRunner.CloudConnectionLostCurrentMode=NetworkRunner.CloudConnectionLostMode.QuickRejoin;
                if(code==0)
                {
                    var lobby=await r.JoinSessionLobby(SessionLobby.ClientServer,customAppSettings:settings,cancellationToken:timeout.Token);
                    if (epoch!=attempt) return;
                    if (!lobby.Ok) Error("連線失敗");
                    else Change(Phase.Rooms);
                    return;
                }
                NetworkRunner.CloudConnectionLost+=OnCloudLost;
                var realtime=new Photon.Realtime.RealtimeClient().SetupForFusion(settings);
                if(!resume) Match=new Match();
                var result=await r.StartGame(new StartGameArgs {
                    GameMode=host?GameMode.Host:GameMode.Client,
                    SessionName=Prefix+code, PlayerCount=Match.Capacity,
                    EnableClientSessionCreation=false,IsVisible=Match.Waiting,IsOpen=true,
                    ConnectionToken=Ticket(resume),Config=NetworkProjectConfig.Global,
                    CustomPhotonAppSettings=settings,RealtimeClient=realtime,
                    Scene=SceneRef.FromIndex(SceneManager.GetActiveScene().buildIndex),
                    SceneManager=r.gameObject.AddComponent<NetworkSceneManagerDefault>(),
                    StartGameCancellationToken=timeout.Token
                });
                if (epoch!=attempt) return;
                if (!result.Ok || !r || !r.IsRunning)
                {
                    if(resume) { Retry(); return; }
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
                    // 短暫保留 Photon 連線。遊戲座位另外保留，滿房也能重連。
                    if(realtime.CurrentRoom!=null) realtime.CurrentRoom.PlayerTtl=5000;
                    Seat=1;
                    restoring=false;
                    SetRecovery(false);
                    Change(Phase.Joined);
                    Broadcast();
                }
                else
                {
                    deadline=Time.realtimeSinceStartup+(resume?8:18);
                    SayHello();
                }
            }
            catch(Exception ex)
            {
                if(attempt!=epoch) return;
                if(resume) { Retry(); return; }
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

        void OnDestroy() => NetworkRunner.CloudConnectionLost-=OnCloudLost;

        void OnCloudLost(NetworkRunner r,ShutdownReason reason,bool reconnecting)
        {
            if (r!=runner || State!=Phase.Joined || restoring) return;
            if(!cloudLost) cloudDeadline=Time.realtimeSinceStartup+5f;
            cloudLost=true;
            if(!reconnecting) cloudDeadline=0;
            SetRecovery(true);
        }

        void SetRecovery(bool pending)
        {
            if(Recovering==pending) return;
            Recovering=pending;
            if(pending) recoveryUntil=Time.realtimeSinceStartup+RecoveryLimit;
            else retries=0;
            Changed?.Invoke();
        }

        // 回前景後直接索取當前局面，不重送先前的派兵操作。
        public void Resume()
        {
            if(State==Phase.Joined) refreshRequested=true;
        }

        void Update()
        {
            float now=Time.realtimeSinceStartup;
            if(Recovering && now>recoveryUntil) { Error(Host?"連線中斷":"房間已關閉"); return; }
            if(retryAt>0)
            {
                if(now>=retryAt)
                {
                    retryAt=0;
                    Connect(Host,Code,true);
                }
                return;
            }
            if (State==Phase.Searching || State==Phase.Joining || restoring)
            {
                if(now>deadline)
                {
                    if(restoring) Retry();
                    else Error("連線失敗");
                    return;
                }
                if (State!=Phase.Searching && cancel==null && runner && runner.IsRunning && !runner.IsServer &&
                    Time.unscaledTime>=helloAt) SayHello();
                return;
            }
            if (State!=Phase.Joined || !runner || !runner.IsRunning) return;
            if(cloudLost && now>=cloudDeadline)
            {
                Retry();
                return;
            }
            if(cloudLost && runner.IsInSession)
            {
                cloudLost=false;
                refreshRequested=true;
            }
            bool stale=!Host && now-lastFrameAt>StaleAfter;
            SetRecovery(cloudLost || stale);
            if(stale && now-lastFrameAt>12f) { Retry(); return; }
            if(cloudLost) return;
            if((refreshRequested || stale) && now>=refreshAt)
            {
                refreshRequested=false;
                refreshAt=now+2f;
                if(Host) Broadcast();
                else if(runner.IsConnectedToServer) SayHello();
            }
            if(!Host) return;
            if (Time.unscaledTime>=rosterAt)
            {
                // 同一幀多人退出時，以目前仍在模擬中的玩家補核回呼名單。
                rosterAt=Time.unscaledTime+1;
                departed.Clear();
                foreach(var player in seats.Keys)
                    if(!runner.IsPlayerValid(player)) departed.Add(player);
                foreach(var player in departed) RemovePlayer(player);
                for(int i=2;i<=Match.Capacity;i++)
                    if(heldUntil[i]>0 && now>=heldUntil[i]) ReleaseSeat(i);
            }
            if (Time.unscaledTime>=broadcastAt) Broadcast();
        }

        ReliableKey Key() => ReliableKey.FromInts(0x49534c44,++message,0,0);
        public void PickAnimal(int animal)
        {
            if(State!=Phase.Joined || Recovering || !Match.Waiting || animal<0 ||
                animal>Match.Capacity || !runner || !runner.IsRunning) return;
            if(Host)
            {
                if(Match.Pick(Seat,animal)) { Broadcast(); Changed?.Invoke(); }
                return;
            }
            // 送出明確的目標，含回合與遞增序號，舊封包不能改掉新選擇。
            var data=new byte[10];
            data[0]=Pick;
            BitConverter.GetBytes(Match.Round).CopyTo(data,1);
            BitConverter.GetBytes(++order).CopyTo(data,5);
            data[9]=(byte)animal;
            runner.SendReliableDataToServer(Key(),data);
        }

        public bool StartRound()
        {
            if(State!=Phase.Joined || !CanStart || !Match.Start()) return false;
            // 局中隱藏房間。只接受帶原座位鑰匙的連線。
            runner.SessionInfo.IsVisible=false;
            Broadcast();
            Changed?.Invoke();
            return true;
        }

        public void Rematch()
        {
            if(!Host || Recovering || State!=Phase.Joined || !Match.Finished) return;
            Match.Return();
            runner.SessionInfo.IsVisible=true;
            Broadcast();
            Changed?.Invoke();
        }

        public bool Send(int from,int to)
        {
            if(Recovering || State!=Phase.Joined || Match.Waiting || Match.Finished || !runner || !runner.IsRunning) return false;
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
            if (!Host || Recovering || !runner || !runner.IsRunning) return;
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
                    RemovePlayer(from,true);
                    return;
                }
                if(data.Length==1 && data[0]==Hello)
                {
                    if(!seats.ContainsKey(from))
                    {
                        var token=r.GetPlayerConnectionToken(from);
                        if(!CheckTicket(token,out Guid id,out int seat)) { r.Disconnect(from); return; }
                        if(seat==0) seat=Match.Join();
                        if(seat==0) { r.Disconnect(from); return; }
                        // 舊連線的離線回呼可能比新連線晚到。
                        var old=seats.FirstOrDefault(pair=>pair.Value==seat);
                        if(old.Value==seat)
                        {
                            seats.Remove(old.Key);
                            if(r.IsPlayerValid(old.Key)) r.Disconnect(old.Key);
                        }
                        seats.Add(from,seat);
                        keys[seat]=id;
                        heldUntil[seat]=0;
                        Changed?.Invoke();
                    }
                    Broadcast();
                }
                else if(data.Length==10 && data[0]==Pick && seats.TryGetValue(from,out int chooser) &&
                        Match.Waiting && Match.Round==BitConverter.ToInt32(data.Slice(1,4)))
                {
                    int seq=BitConverter.ToInt32(data.Slice(5,4));
                    if(seq<=lastPick[chooser]) return;
                    lastPick[chooser]=seq;
                    if(Match.Pick(chooser,data[9])) Changed?.Invoke();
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
            if(data.Length==1 && data[0]==Goodbye) { Error("房間已關閉"); return; }
            bool waiting=Match.Waiting,finished=Match.Finished;
            int previous=Match.Members,round=Match.Round,picks=Match.PickRevision;
            int assigned=Match.ReadFrame(data.ToArray(),Recovering);
            if(assigned==0) return;
            Seat=assigned;
            restoring=false;
            lastFrameAt=Time.realtimeSinceStartup;
            if(Recovering) SetRecovery(false);
            if(State!=Phase.Joined || waiting!=Match.Waiting || finished!=Match.Finished ||
                previous!=Match.Members || round!=Match.Round || picks!=Match.PickRevision) Change(Phase.Joined);
            Snapshot?.Invoke();
        }

        bool CheckTicket(byte[] ticket,out Guid id,out int seat)
        {
            id=Guid.Empty;
            seat=0;
            if(ticket==null || ticket.Length!=17) return false;
            id=new Guid(new ReadOnlySpan<byte>(ticket,1,16));
            if(id==Guid.Empty) return false;
            int found=Array.IndexOf(keys,id);
            if(ticket[0]==0) return found<0 && Match.Waiting && Match.Size<Match.Capacity;
            if(ticket[0]!=1 || found<2 || !Match.Present(found)) return false;
            seat=found;
            return heldUntil[seat]==0 || Time.realtimeSinceStartup<heldUntil[seat];
        }

        public void OnConnectRequest(NetworkRunner r,NetworkRunnerCallbackArgs.ConnectRequest request,byte[] token)
        {
            if(r==runner && Host && CheckTicket(token,out _,out _))
                request.Accept();
            else request.Refuse();
        }
        public void OnPlayerLeft(NetworkRunner r,PlayerRef player)
        {
            if(r==runner && Host) RemovePlayer(player);
        }

        void RemovePlayer(PlayerRef player,bool intentional=false)
        {
            if(!seats.TryGetValue(player,out int seat)) return;
            seats.Remove(player);
            if(intentional) ReleaseSeat(seat);
            else
            {
                heldUntil[seat]=Time.realtimeSinceStartup+RecoveryLimit;
                Changed?.Invoke();
            }
        }

        public bool Away(int seat) => heldUntil[seat]>0;

        void ReleaseSeat(int seat)
        {
            keys[seat]=Guid.Empty;
            lastPick[seat]=0;
            heldUntil[seat]=0;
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
            if(State==Phase.Joined) Retry();
            else Error("連線中斷");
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
