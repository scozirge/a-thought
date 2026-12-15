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

    public static void Main()
    {
        Rules();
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
