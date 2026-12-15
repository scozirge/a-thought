using System;
using System.Collections.Generic;

namespace Island
{
    public enum Result { Playing, Won, Lost, Finished }

    public sealed class Base
    {
        public int Team, Count, Growth;
        public int LastHit = -100, Changed = -100;
        public Base(Port port) { Team = port.Team; Count = port.Count; }
    }

    public sealed class Wave
    {
        public readonly int Team, From, To, Start, Travel, Size;
        public int Arrived;
        // 三顆一排，同排略為錯開。
        public int Offset(int i) => i / 3 * 2 + i % 3 / 2;

        public Wave(int team, int from, int to, int start, int travel, int size)
        {
            Team = team;
            From = from;
            To = to;
            Start = start;
            Travel = travel;
            Size = size;
        }
    }

    // 無 Unity 相依。所有玩家與電腦都經過相同的派兵檢查，模擬只用整數步進。
    public sealed class Battle
    {
        public const int Hz = 20;
        public const int CooldownTicks = Hz;
        const int SoloPlayer = 1;
        public const int Max = 99;
        public readonly Stage Stage;
        public readonly Base[] Bases;
        public readonly List<Wave> Waves = new List<Wave>();
        public int Tick { get; private set; }
        public bool Started { get; private set; }
        public Result Result { get; private set; }
        public int Revision { get; private set; }
        public int LastCapture { get; private set; }
        public readonly int Level;
        public bool Online => Level < 0;
        public int Winner { get; private set; }
        readonly int[,] travel;
        readonly int[] nextMove;
        readonly int[] readyAt;
        readonly int[] incoming;

        // 座位決定控制權、出生位置與難度。動物只決定頭像、隊色和行進徽章。
        readonly byte[] animals;
        public int Animal(int team) => animals[team];

        public Battle(int level,int animal=1) : this(Campaign.All[level],new byte[]{0,1,2,3,4,5,6,7,8},level)
        {
            if(animal<1 || animal>=animals.Length) throw new ArgumentOutOfRangeException(nameof(animal));
            animals[SoloPlayer]=(byte)animal;
            animals[animal]=SoloPlayer;
        }

        internal Battle(Stage stage,byte[] choices,int level=-1)
        {
            animals=(byte[])choices.Clone();
            Level = level;
            Stage = stage;
            Started = Online;
            Bases = Array.ConvertAll(Stage.Ports, p => new Base(p));
            incoming = new int[Bases.Length];
            nextMove = new int[Stage.Factions+1];
            readyAt = new int[Stage.Factions+1];
            for (int t = 2; t <= Stage.Factions; t++)
                nextMove[t] = Stage.ThinkTicks + (t-2) * 7;
            travel = new int[Bases.Length,Bases.Length];
            for (int i = 0; i < Bases.Length; i++)
            for (int j = 0; j < i; j++)
            {
                int x = Stage.Ports[i].X - Stage.Ports[j].X;
                int y = Stage.Ports[i].Y - Stage.Ports[j].Y;
                travel[i,j] = travel[j,i] = 5 + (int)(Math.Sqrt(x*x + y*y) / 11);
            }
        }

        // 同一位玩家所有據點共用一次派兵冷卻，暫停模擬也會暫停冷卻。
        public int ReadyIn(int team) => team>=1 && team<readyAt.Length ? Math.Max(0,readyAt[team]-Tick) : 0;
        internal void SetCooldown(int team,int ticks) => readyAt[team]=Tick+ticks;

        internal bool CanSend(int team, int from, int to)
        {
            return Result==Result.Playing && from!=to && team>=1 && team<=Stage.Factions &&
                   (uint)from<Bases.Length && (uint)to<Bases.Length && ReadyIn(team)==0 &&
                   Bases[from].Team==team && Bases[from].Count>=2;
        }

        public bool Send(int team, int from, int to)
        {
            if (!CanSend(team,from,to)) return false;
            var source = Bases[from];
            SetCooldown(team,CooldownTicks);
            Waves.Add(new Wave(team, from, to, Tick, travel[from,to], source.Count-1));
            source.Count = 1;
            Started = true;
            return true;
        }

        public void Step()
        {
            if (!Started || Result != Result.Playing) return;
            Tick++;
            foreach (var b in Bases)
            {
                if (b.Team == 0 || b.Count == Max) continue;
                if (++b.Growth < (b.Team == SoloPlayer ? Hz : Stage.EnemyGrowth)) continue;
                b.Growth = 0;
                b.Count++;
            }

            for (int i = Waves.Count-1; i >= 0; i--)
            {
                var w = Waves[i];
                var b = Bases[w.To];
                while (w.Arrived < w.Size && Tick >= w.Start + w.Travel + w.Offset(w.Arrived))
                {
                    w.Arrived++;
                    b.LastHit = Tick;
                    if (w.Team == b.Team) b.Count = Math.Min(Max, b.Count+1);
                    else if (b.Count > 0) b.Count--;
                    else
                    {
                        b.Count = 1;
                        b.Team = w.Team;
                        b.Growth = 0;
                        b.Changed = Tick;
                        Revision++;
                        LastCapture = w.To;
                    }
                }
                if (w.Arrived == w.Size) Waves.RemoveAt(i);
            }

            // 最後一支在途隊伍仍有機會奪回據點。
            int alive = 0;
            foreach (var b in Bases) if (b.Team > 0) alive |= 1 << b.Team;
            foreach (var w in Waves) alive |= 1 << w.Team;
            if (Online)
            {
                if ((alive & (alive-1)) == 0)
                {
                    Result = Result.Finished;
                    for (int team = 1; team <= Stage.Factions; team++)
                        if (alive == 1 << team) Winner = team;
                }
                return;
            }
            if ((alive & (1 << SoloPlayer)) == 0) Result = Result.Lost;
            else if (alive == (1 << SoloPlayer)) Result = Result.Won;
            else for (int team = 2; team <= Stage.Factions; team++)
            {
                if (Tick < nextMove[team]) continue;
                bool sent = Think(team);
                nextMove[team] = Tick + (sent ? Stage.ThinkTicks : 10);
            }
        }

        internal void Withdraw(int team)
        {
            if (!Online || Result != Result.Playing) return;
            Waves.RemoveAll(w => w.Team == team);
            foreach (var b in Bases)
            {
                if (b.Team != team) continue;
                b.Team = b.Growth = 0;
                b.Count = Math.Min(7,b.Count);
                Revision++;
            }
        }

        internal void SetClock(int tick, int winner, bool finished)
        {
            Tick = tick;
            Winner = winner;
            Result = finished ? Result.Finished : Result.Playing;
        }

        internal void SetBase(int index, int team, int count)
        {
            var b = Bases[index];
            if (b.Team != team)
            {
                b.Team = team;
                b.Changed = Tick;
                LastCapture = index;
                Revision++;
            }
            if (b.Count > count) b.LastHit = Tick;
            b.Count = count;
        }

        bool Think(int team)
        {
            Array.Clear(incoming, 0, incoming.Length);
            foreach (var w in Waves)
            {
                if (w.Team == team) incoming[w.To] += w.Size - w.Arrived;
                else if (Bases[w.To].Team == team) incoming[w.To] -= w.Size - w.Arrived;
            }
            int best = int.MinValue, from = -1, to = -1;
            for (int a = 0; a < Bases.Length; a++)
            {
                var src = Bases[a];
                if (src.Team != team || src.Count < 5) continue;
                if (Level >= 5 && incoming[a] < -2 && src.Count + incoming[a] > 0) continue;
                for (int b = 0; b < Bases.Length; b++)
                {
                    if (a == b) continue;
                    var dst = Bases[b];
                    int time = travel[a,b], score;
                    if (dst.Team == team)
                    {
                        if (Level < 4 || incoming[b] >= 0 || dst.Count + incoming[b] > 1) continue;
                        score = 75 - time + Math.Min(18, src.Count);
                    }
                    else
                    {
                        int need = dst.Count - incoming[b] + (dst.Team == 0 ? 0 : time / Hz);
                        // 滿員時先削減對手防守，其他據點才有機會接力進攻。
                        if (need < 0 || (src.Count <= need + 1 && src.Count < Max)) continue;
                        int bonus = dst.Team == 0 ? 20 - 3*Level : 7*Level;
                        score = bonus - time - 2*need + Math.Min(src.Count, 28);
                    }
                    if (score > best) { best = score; from = a; to = b; }
                }
            }
            return from >= 0 && Send(team, from, to);
        }
    }
}
