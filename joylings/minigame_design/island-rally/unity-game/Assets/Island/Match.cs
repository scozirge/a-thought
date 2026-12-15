using System;
using System.IO;

namespace Island
{
    // 座位 1 固定給房主。局中離開時保留其他人的動物與出生位置。
    public sealed class Match
    {
        public const int Capacity = 8;
        public int Members { get; private set; } = 1;
        public int Size => Count(Members);
        public int Round { get; private set; }
        public Battle Game { get; private set; }
        public bool Waiting => Game == null;
        public bool Finished => Game != null && Game.Result == Result.Finished;
        int lineup, lastFrame;
        readonly byte[] picks = new byte[Capacity+1];
        public int PickRevision { get; private set; }
        public int Animal(int seat) => Present(seat) ? picks[seat] : 0;
        public int Owner(int animal)
        {
            if(animal<1 || animal>Roster.Count) return 0;
            for(int seat=1;seat<=Capacity;seat++) if(picks[seat]==animal) return seat;
            return 0;
        }

        public int Picked
        {
            get
            {
                int n=0;
                for(int seat=1;seat<=Capacity;seat++) if(picks[seat]!=0) n++;
                return n;
            }
        }

        // 房主依抵達順序裁決，換選失敗時保留原本的動物。0 代表放回。
        public bool Pick(int seat,int animal)
        {
            if(!Waiting || !Present(seat) || animal<0 || animal>Roster.Count ||
                picks[seat]==animal || Owner(animal)!=0) return false;
            picks[seat]=(byte)animal;
            PickRevision++;
            return true;
        }
        readonly int[] inputs = new int[Capacity+1];

        static int Count(int mask)
        {
            int n=0;
            for (;mask>0;mask&=mask-1) n++;
            return n;
        }

        public bool Present(int seat) => seat>=1 && seat<=Capacity && (Members & (1<<(seat-1)))!=0;
        public int Join()
        {
            if (!Waiting) return 0;
            for (int i=2;i<=Capacity;i++)
            {
                if (Present(i)) continue;
                Members |= 1<<(i-1);
                return i;
            }
            return 0;
        }

        public void Leave(int seat)
        {
            if (!Present(seat) || seat==1) return;
            Members &= ~(1<<(seat-1));
            picks[seat]=0;
            Game?.Withdraw(seat);
        }

        public bool Start()
        {
            if (!Waiting || Size<2 || Picked!=Size) return false;
            lineup=Members;
            Round++;
            Array.Clear(inputs,0,inputs.Length);
            Game=new Battle(Map(lineup),picks);
            return true;
        }

        public void Return()
        {
            if (Finished) Game=null;
        }

        public bool Order(int seat,int round,int serial,int from,int to)
        {
            if (!Present(seat) || round!=Round || Waiting || Finished || serial<=inputs[seat]) return false;
            inputs[seat]=serial;
            return Game.Send(seat,from,to);
        }

        // 加入者立即看到冷卻，由房主確認指令後校正剩餘時間。
        internal bool PredictOrder(int seat,int serial,int from,int to)
        {
            if (!Present(seat) || Waiting || serial<=inputs[seat] || !Game.CanSend(seat,from,to)) return false;
            inputs[seat]=serial;
            Game.SetCooldown(seat,Battle.CooldownTicks);
            return true;
        }

        // 前 n 個位置為玩家，其後 n 個為各自附近的空地。最後一塊為較難佔領的中央據點。
        // 每多一人增加一座起點和兩塊空地，另有三塊共用空地。
        static Stage Map(int mask)
        {
            int n=Count(mask);
            (int x,int y)[] points=n switch
            {
                2 => new[]{(150,300),(850,300),
                           (255,135),(745,465),
                           (255,465),(745,135),
                           (500,105),(500,495),(500,300)},
                3 => new[]{(500,95),(114,406),(886,406),
                           (317,112),(131,219),(869,219),
                           (683,112),(290,483),(710,483),
                           (335,292),(665,292),(500,316)},
                4 => new[]{(158,108),(842,492),(842,108),(158,492),
                           (328,110),(672,490),(672,110),(328,490),
                           (115,300),(885,300),(307,300),(693,300),
                           (500,100),(500,500),(500,300)},
                5 => new[]{(500,90),(210,510),(790,510),(115,90),(885,90),
                           (403,230),(308,370),(692,370),(210,230),(790,230),
                           (597,230),(115,370),(885,370),(308,90),(692,90),
                           (403,510),(597,510),(500,350)},
                6 => new[]{(88,122),(912,478),(500,102),(500,498),(912,122),(88,478),
                           (226,102),(774,498),(362,94),(638,506),(774,102),(226,498),
                           (88,300),(912,300),(638,94),(362,506),(226,300),(774,300),
                           (362,300),(638,300),(500,300)},
                7 => new[]{(96,90),(702,510),(904,90),(298,510),(500,90),(86,370),(914,370),
                           (86,230),(638,370),(914,230),(362,370),(500,230),(96,510),(904,510),
                           (298,90),(702,90),(224,230),(362,230),(638,230),(776,230),(224,370),
                           (776,370),(500,510),(500,370)},
                8 => new[]{(86,90),(914,510),(638,90),(362,510),(914,90),(86,510),(362,90),(638,510),
                           (86,230),(914,370),(638,230),(362,370),(914,230),(86,370),(362,230),(638,370),
                           (224,90),(776,510),(776,90),(224,510),(500,90),(500,510),(224,230),(776,370),
                           (776,230),(224,370),(500,300)},
                _ => throw new ArgumentOutOfRangeException(nameof(mask))
            };
            var ports=new Port[points.Length];
            int seat=0;
            for(int i=0;i<points.Length;i++)
            {
                int team=0;
                if(i<n)
                {
                    while((mask & (1<<seat))==0) seat++;
                    team=++seat;
                }
                ports[i]=new Port(points[i].x,points[i].y,i<n?20:i==points.Length-1?7:5,team);
            }
            return new Stage(148-n*7,0,Battle.Hz,ports);
        }

        // 小型完整快照。接收方只更新畫面，漏掉中間一幀也可在下一幀追上房主。
        public byte[] Frame(int serial,int seat)
        {
            using var buf=new MemoryStream();
            using var w=new BinaryWriter(buf);
            w.Write(serial);
            w.Write((byte)seat);
            w.Write((byte)Members);
            w.Write(Round);
            w.Write((byte)(Waiting?0:lineup));
            // 局中離房仍保留該局的圖像，回房後就釋放，不佔新玩家的動物。
            for(int i=1;i<=Capacity;i++) w.Write((byte)(Waiting?picks[i]:Game.Animal(i)));
            if (Waiting) return buf.ToArray();
            w.Write(Game.Tick);
            w.Write((byte)(Finished ? Game.Winner : 255));
            w.Write(inputs[seat]);
            w.Write((byte)Game.ReadyIn(seat));
            foreach(var b in Game.Bases)
            {
                w.Write((byte)b.Team);
                w.Write((byte)b.Count);
            }
            w.Write((ushort)Game.Waves.Count);
            foreach(var wave in Game.Waves)
            {
                w.Write((byte)wave.Team);
                w.Write((byte)wave.From);
                w.Write((byte)wave.To);
                w.Write((byte)(Game.Tick-wave.Start));
                w.Write((byte)wave.Travel);
                w.Write((byte)wave.Size);
                w.Write((byte)wave.Arrived);
            }
            return buf.ToArray();
        }

        public int ReadFrame(byte[] bytes,bool resuming=false)
        {
            const int header=11+Capacity;
            if (bytes.Length<header) return 0;
            using var r=new BinaryReader(new MemoryStream(bytes));
            int serial=r.ReadInt32(),seat=r.ReadByte(),mask=r.ReadByte(),round=r.ReadInt32(),start=r.ReadByte();
            if (serial<=lastFrame || round<Round || seat<2 || seat>Capacity ||
                (mask&1)==0 || (mask&(1<<(seat-1)))==0) return 0;
            var choices=new byte[Capacity+1];
            int used=0, roster=start==0?mask:start;
            for(int i=1;i<=Capacity;i++)
            {
                byte animal=choices[i]=r.ReadByte();
                bool occupied=(roster & (1<<(i-1)))!=0;
                if(animal==0) { if(start!=0 && occupied) return 0; continue; }
                if(!occupied || animal>Roster.Count || (used & (1<<animal))!=0) return 0;
                used|=1<<animal;
            }
            if (start==0)
            {
                if (bytes.Length!=header) return 0;
                Game=null;
            }
            else
            {
                if (Count(start)<2 || (mask&start)!=mask || bytes.Length<header+12) return 0;
                Battle game=(Game==null || round!=Round || lineup!=start) ? new Battle(Map(start),choices) : Game;
                for(int i=1;i<=Capacity;i++) if(game.Animal(i)!=choices[i]) return 0;
                int tick=r.ReadInt32(),winner=r.ReadByte();
                int acknowledged=r.ReadInt32(), remaining=r.ReadByte();
                int first=(int)r.BaseStream.Position, end=first+game.Bases.Length*2;
                if(tick<0 || (winner>8 && winner!=255) || acknowledged<0 || remaining>Battle.CooldownTicks ||
                    bytes.Length<end+2 || bytes.Length!=end+2+BitConverter.ToUInt16(bytes,end)*7) return 0;
                for(int p=first;p<end;p+=2) if(bytes[p]>8 || bytes[p+1]>Battle.Max) return 0;
                for(int p=end+2;p<bytes.Length;p+=7)
                    if(bytes[p]<1 || bytes[p]>8 || bytes[p+1]>=game.Bases.Length ||
                       bytes[p+2]>=game.Bases.Length || bytes[p+4]==0 || bytes[p+5]>Battle.Max) return 0;
                game.SetClock(tick,winner==255?0:winner,winner!=255);
                // 送出指令前產生的快照不能提早解除冷卻。
                // 重新接回時以房主的最後一筆為準，避免遺失的指令卡住冷卻。
                if(resuming || game!=Game || acknowledged>=inputs[seat])
                {
                    game.SetCooldown(seat,remaining);
                    inputs[seat]=acknowledged;
                }
                for(int i=0;i<game.Bases.Length;i++) game.SetBase(i,r.ReadByte(),r.ReadByte());
                int count=r.ReadUInt16();
                game.Waves.Clear();
                for(int i=0;i<count;i++)
                {
                    var wave=new Wave(r.ReadByte(),r.ReadByte(),r.ReadByte(),tick-r.ReadByte(),r.ReadByte(),r.ReadByte());
                    wave.Arrived=r.ReadByte();
                    game.Waves.Add(wave);
                }
                Game=game;
            }
            for(int i=1;i<=Capacity;i++)
            {
                byte next=(mask & (1<<(i-1)))!=0 ? choices[i] : (byte)0;
                if(picks[i]!=next) { picks[i]=next; PickRevision++; }
            }
            Members=mask;
            lineup=start;
            Round=round;
            lastFrame=serial;
            return seat;
        }
    }
}
