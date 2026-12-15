using System;
using System.Collections.Generic;
using Island;

static class Checks
{
    static void Require(bool ok, string message)
    {
        if (!ok) throw new Exception(message);
    }
    static void Rules()
    {
        var b = new Battle(0);
        for (int i=0; i<400; i++) b.Step();
        Require(b.Tick == 0 && !b.Started, "首步前應靜止");
        Require(!b.Send(1,0,-1) && !b.Send(2,0,1) && !b.Send(1,0,0) && !b.Send(0,1,2) &&
                !b.Send(1,5,1) && !b.Send(1,3,0), "越權指令");
        Require(b.Send(1,0,1) && !b.Send(1,0,2) && b.Bases[0].Count == 1, "出發留守數量");
        while (b.Waves.Count > 0) b.Step();
        Require(b.Bases[1].Team == 1 && b.Bases[1].Count == 15, "中立地易手時兵力計算");
        Require(b.Send(1,1,0), "增援");
        while (b.Waves.Count > 0) b.Step();
        Require(b.Bases[0].Count > 14, "增援抵達");
        b = new Battle(0);
        Require(b.Send(1,0,1), "第一次出發");
        b.Bases[0].Team = 2;
        b.Step();
        Require(b.Result == Result.Playing, "仍有隊伍在路上");
        for (int i=0; i<50; i++) b.Step();
        Require(b.Result == Result.Playing && b.Bases[1].Team == 1, "奪回地盤");
        b.Bases[1].Team = 2;
        b.Step();
        Require(b.Result == Result.Lost && !b.Send(2,0,2), "結束時不能再派兵");
        b = new Battle(0);
        b.Bases[3].Team = 1;
        b.Send(1,0,1);
        b.Step();
        Require(b.Result == Result.Won, "不必清空中立地");
    }

    // 固定反應間隔、隨機偏好近處或弱點。只走正常 Send，禁止更動對戰狀態。
    static Battle Play(int level, int gap, int seed)
    {
        var r = new Random(seed);
        var b = new Battle(level);
        int next = 0, range = r.Next(3,12), attack = r.Next(-12,27);
        var soon = new int[b.Bases.Length];
        for (int t=0; t<20*240 && b.Result == Result.Playing; t++)
        {
            if (t >= next)
            {
                int from=-1,to=-1,best=int.MinValue;
                Array.Clear(soon);
                foreach (var w in b.Waves) if (w.Team == 1) soon[w.To] += w.Size - w.Arrived;
                for (int i=0; i<b.Bases.Length; i++)
                for (int j=0; j<b.Bases.Length; j++)
                {
                    var a=b.Bases[i]; var z=b.Bases[j];
                    if (a.Team!=1 || z.Team==1 || a.Count<4 || soon[j]>z.Count) continue;
                    var p=b.Stage.Ports[i]; var q=b.Stage.Ports[j];
                    int dist=(int)Math.Sqrt((q.X-p.X)*(q.X-p.X)+(q.Y-p.Y)*(q.Y-p.Y));
                    int cost=z.Count+(z.Team==0 ? 0 : dist/215+1)-soon[j];
                    if (a.Count<=cost+1 && t < 20*45) continue;
                    int score = Math.Min(16,a.Count) - cost*3 - dist*range/100 + (z.Team==0?0:attack) +r.Next(10);
                    if (score>best) {best=score; from=i;to=j;}
                }
                next=t+(b.Send(1,from,to)?gap+r.Next(6):5);
            }
            b.Step();
        }
        return b;
    }

    static void PickAll(Match m)
    {
        for(int i=1;i<=Match.Capacity;i++) if(m.Present(i)) Require(m.Pick(i,i),"各自選角");
    }

    static void Animals()
    {
        var all=new HashSet<int>();
        foreach(var group in new[]{Roster.Animals,Roster.Zodiac})
        foreach(int animal in group)
        {
            Require(all.Add(animal) || animal==Roster.Dog,"只有狗可以在兩組出現");
            var b=new Battle(9,animal,group==Roster.Zodiac);
            Require(b.Animal(0)==0 && b.Animal(1)==animal,"單機選動物");
            var pool=new HashSet<int>();
            for(int i=1;i<=b.Stage.Factions;i++)
                Require(Array.IndexOf(group,b.Animal(i))>=0 && pool.Add(b.Animal(i)),"電腦同組且不撞色");
        }
        Require(Roster.Animals.Length==5 && Roster.Zodiac.Length==12 && all.Count==16,"角色清單");
        var full=new Match();
        for(int i=2;i<=8;i++) full.Join();
        for(int i=1;i<=8;i++) Require(full.Pick(i,8+i),"角色編號大於座位數");
        Require(full.Start(),"高編號角色開局");
        var fullPeer=new Match();
        Require(fullPeer.ReadFrame(full.Frame(1,8))==8 && fullPeer.Game.Animal(8)==16,"高編號角色同步");
        var m=new Match();
        var peer=new Match();
        m.Join();
        Require(!m.Start() && !m.Pick(0,3) && !m.Pick(3,1) && !m.Pick(2,17),"尚未選角和無效選角");
        Require(m.Pick(1,Roster.Dog) && !m.Pick(2,Roster.Dog) && m.Pick(1,0),"狗在兩組共用");
        Require(m.Pick(2,8) && !m.Start() && !m.Pick(1,8) && m.Owner(8)==2,"同一隻只能先到者取得");
        Require(m.Pick(1,2) && !m.Pick(2,2) && m.Animal(2)==8,"搶選失敗保留原動物");
        Require(m.Pick(2,0) && !m.Start() && m.Owner(8)==0 && m.Pick(2,7),"可以放回重選");
        var bytes=m.Frame(1,2);
        bytes[12]=bytes[11];
        Require(peer.ReadFrame(bytes)==0 && peer.Picked==0,"拒絕重複的選角快照");
        Require(peer.ReadFrame(m.Frame(1,2))==2 && peer.Animal(1)==2 && peer.Animal(2)==7,"選角同步");
        Require(m.Start() && !m.Pick(1,3) && m.Game.Animal(1)==2 && m.Game.Animal(2)==7,"開局鎖定動物");
        Require(peer.ReadFrame(m.Frame(2,2),true)==2 && peer.Game.Animal(2)==7,"重連後保留動物");
        Require(m.Order(2,1,1,1,2) && m.Game.Animal(m.Game.Waves[0].Team)==7,"移動徽章使用正確動物");
        m.Leave(2);
        m.Game.Step();
        m.Return();
        Require(m.Animal(1)==2 && m.Join()==2 && !m.Start() && m.Pick(2,7),"回房保留選擇並釋出離房者的動物");
        Console.WriteLine("單機選角、搶選、換角、準備、連線同步、重連及離房釋放通過");
    }

    static void Cooldown()
    {
        var b=new Battle(0);
        b.Bases[1].Team=1;
        Require(b.ReadyIn(1)==0 && !b.Send(1,0,0) && b.ReadyIn(1)==0,"無效操作不消耗冷卻");
        Require(b.Send(1,0,2) && b.ReadyIn(1)==Battle.Hz,"派兵後冷卻一秒");
        Require(b.Send(2,3,2),"另一隊可以同時出發");
        for(int i=0;i<Battle.Hz;i++)
        {
            Require(b.ReadyIn(1)==Battle.Hz-i && !b.Send(1,1,0),"不能從其他據點繞過冷卻");
            b.Step();
        }
        Require(b.ReadyIn(1)==0 && b.Send(1,1,0),"冷卻後可再派兵");

        var host=new Match();
        var guest=new Match();
        host.Join();
        PickAll(host);
        host.Start();
        host.Game.Bases[2].Team=2;
        Require(guest.ReadFrame(host.Frame(1,2))==2 && guest.PredictOrder(2,1,1,0),"加入者立即顯示冷卻");
        Require(guest.ReadFrame(host.Frame(2,2))==2 && guest.Game.ReadyIn(2)>0 &&
                !guest.PredictOrder(2,2,2,0),"舊快照不能消除冷卻");
        Require(host.Order(2,1,1,1,0) && !host.Order(2,1,2,2,0),"房主阻止連續派兵");
        for(int i=0;i<7;i++) host.Game.Step();
        Require(guest.ReadFrame(host.Frame(3,2))==2 && guest.Game.ReadyIn(2)==Battle.Hz-7,"同步剩餘時間");
        for(int i=7;i<Battle.Hz;i++) host.Game.Step();
        Require(guest.ReadFrame(host.Frame(4,2))==2 && guest.Game.ReadyIn(2)==0,"同步冷卻結束");
        Require(guest.PredictOrder(2,3,2,0),"可預先顯示第二次冷卻");
        host.Game.Bases[2].Team=1;
        Require(!host.Order(2,1,3,2,0) && guest.ReadFrame(host.Frame(5,2))==2 &&
                guest.Game.ReadyIn(2)==0,"派兵遭拒後解除預估冷卻");
        var freshHost=new Match();
        freshHost.Join();
        PickAll(freshHost);
        freshHost.Start();
        var client=new Match();
        client.ReadFrame(freshHost.Frame(1,2));
        Require(client.PredictOrder(2,1,1,0),"中斷前先顯示冷卻");
        Require(client.ReadFrame(freshHost.Frame(2,2),true)==2 && client.Game.ReadyIn(2)==0 &&
                client.Game.Waves.Count==0 && client.PredictOrder(2,2,1,0),"重連清掉未送達的派兵，不重播舊指令");
        Require(freshHost.Order(2,1,2,1,0) && client.ReadFrame(freshHost.Frame(3,2),true)==2 &&
                client.Game.ReadyIn(2)==Battle.Hz && client.Game.Waves.Count==1,"重連保留已送達的派兵及冷卻");
        Console.WriteLine("每隊獨立冷卻、重新派兵、房主核對、斷線回復及連線時間校正通過");
    }

    static void Rooms()
    {
        for(int size=2;size<=Match.Capacity;size++)
        {
            var m=new Match();
            Require(m.Waiting && !m.Start(),"房主須等其他人");
            for(int i=2;i<=size;i++) Require(m.Join()==i,"分配座位");
            if(size==8) Require(m.Join()==0,"滿房");
            var guest=new Match();
            Require(guest.ReadFrame(m.Frame(1,size))==size && guest.Waiting && guest.Size==size,"房間快照");
            PickAll(m);
            Require(m.Start() && m.Round==1 && m.Join()==0 && !m.Start(),"開局鎖定");
            var b=m.Game;
            Require(b.Started && b.Online && b.Bases.Length==size*3+3,"依人數配置據點");
            var ports=b.Stage.Ports;
            for(int i=0;i<ports.Length;i++)
            {
                var p=ports[i];
                Require(p.Team==(i<size?i+1:0) && p.Count==(i<size?20:i==ports.Length-1?7:5),"公平開局");
                Require(p.X>=85 && p.X<=915 && p.Y>=85 && p.Y<=515,"地圖邊界");
                if (i<size)
                {
                    int nearby=0;
                    for(int k=size;k<ports.Length-1;k++)
                    {
                        int dx=p.X-ports[k].X, dy=p.Y-ports[k].Y;
                        if(dx*dx+dy*dy<=210*210) nearby++;
                    }
                    Require(nearby>=2,"每個起點附近至少兩塊空地");
                }
                for(int j=0;j<i;j++)
                {
                    int x=p.X-ports[j].X,y=p.Y-ports[j].Y;
                    Require(x*x+y*y>=136*136,"據點距離 "+size);
                }
            }
            for(int t=0;t<120;t++) b.Step();
            Require(b.Waves.Count==0 && b.Bases[size-1].Count==26,"連線無電腦、相同增長速度");
            Require(!m.Order(1,1,1,size-1,0) && !m.Order(size,0,1,size-1,0)
                    && !m.Order(0,1,1,0,1) && !m.Order(size,1,2,size-1,255),"攔截無效指令");
            Require(m.Order(size,1,3,size-1,size) && m.Order(1,1,2,0,ports.Length-1),"派出小球");
            for(int t=0;t<8;t++) b.Step();
            var packet=m.Frame(2,size);
            Require(guest.ReadFrame(packet)==size && guest.Game.Tick==b.Tick && guest.Game.Waves.Count==2,"同步時間與小球");
            Require(guest.Game.Waves[0].Size==25 && guest.Game.Waves[0].From==size-1 && guest.Game.Waves[0].Team==size,"小球來源");
            Require(guest.ReadFrame(packet)==0 && guest.ReadFrame(m.Frame(3,size)[..^1])==0,"過時與不完整快照");
            for(int t=0;t<150;t++) b.Step();
            Require(b.Bases[size].Team==size && !m.Order(size,1,3,size,0),"佔領與指令去重");
            Require(guest.ReadFrame(m.Frame(4,size))==size && guest.Game.Bases[size].Team==size,"同步佔領");
            if(size>2)
            {
                m.Leave(2);
                Require(!m.Present(2) && b.Bases[1].Team==0 && b.Result==Result.Playing,"離開不影響其他玩家");
            }
            for(int i=3;i<size;i++) m.Leave(i);
            Require(m.Order(1,1,4,0,size),"最後的在途小球");
            foreach(var v in b.Bases) if(v.Team==1) v.Team=size;
            b.Step();
            Require(!m.Finished,"在途小球仍可反攻");
            for(int t=0;t<150;t++) b.Step();
            Require(m.Finished && b.Winner==size && guest.ReadFrame(m.Frame(5,size))==size &&
                    guest.Game.Winner==size && guest.Finished,"勝負一致");
            m.Return();
            Require(guest.ReadFrame(m.Frame(6,size))==size && guest.Waiting && m.Size==2,"一起回房");
            Require(m.Start() && m.Round==2 && m.Game.Bases.Length==9 && m.Game.Bases[1].Team==size &&
                    !m.Order(size,1,5,1,0),"重排地圖、保留動物、拒收上局訊息");
            m.Leave(size);
            m.Game.Step();
            Require(m.Finished && m.Game.Winner==1,"剩下的玩家獲勝");
            m.Return();
            Require(m.Join()==2,"回收離開的座位");
        }
        var burst=new Match();
        for(int i=2;i<=8;i++) burst.Join();
        PickAll(burst);
        burst.Start();
        for(int i=3;i<=8;i++) Require(burst.Order(i,1,1,i-1,0),"多人同時派兵");
        foreach(int seat in new[]{6,4,3,6,8,5,7,3,4,5,7,8}) burst.Leave(seat);
        var remaining=new Match();
        Require(remaining.ReadFrame(burst.Frame(1,2))==2 && remaining.Size==2 &&
                remaining.Game.Waves.Count==0 && remaining.Game.Bases.Length==27,"多人同時離開、重複通知、保留原本地圖");
        for(int i=2;i<8;i++) Require(remaining.Game.Bases[i].Team==0,"離房後不留隊伍");
        Require(burst.Order(2,1,1,1,0) && burst.Order(1,1,1,0,1),"留下的兩人仍可操作");
        Console.WriteLine("2～8 人開房、地圖、派兵權限、同步、同時離開、勝負與再開局通過");
    }

    public static void Main()
    {
        Rules();
        Animals();
        Cooldown();
        Rooms();
        Require(Campaign.All.Length==10, "關卡數");
        Console.WriteLine("關卡  據點  反應間隔約 5 / 3 / 2 / 1.3 / 0.8 秒，各 40 場勝場數");
        for (int l=0; l<Campaign.All.Length; l++)
        {
            int top=0; var s=Campaign.All[l];
            Require(l==0 || (s.ThinkTicks<Campaign.All[l-1].ThinkTicks && s.EnemyGrowth<=Campaign.All[l-1].EnemyGrowth && s.Ports.Length>Campaign.All[l-1].Ports.Length), "難度參數");
            Console.Write($"{l+1,3}   {s.Ports.Length,3}   ");
            foreach (int delay in new[]{97,57,37,23,13})
            {
                var times = new List<int>();
                for (int i=0; i<40; i++)
                {
                    var b = Play(l,delay+i%13-6,i);
                    if (b.Result==Result.Won) times.Add(b.Tick/Battle.Hz);
                }
                times.Sort();
                Console.Write($" {times.Count,2}({(times.Count>0?times[times.Count/2]:0),3}s)");
                top += times.Count;
            }
            Console.WriteLine();
            Require(top>0, $"第 {l+1} 關未通過");
        }
    }
}
