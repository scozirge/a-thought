using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using UnityEngine;

namespace Island
{
    public sealed partial class IslandGame : MonoBehaviour
    {
        const string ProgressKey = "islands.stars.v1", LevelKey = "islands.next.v1", MuteKey = "islands.mute";
        const int Menu = -1, Restart = -2, Pause = -3, Close = -4, Sound = -5, Next = -6, Choose = 100;
        enum Page { Game, Levels, Pause, Win, Loss }
        Page page, returnPage;
        Battle battle;
        SeaMap map;
        float accumulator, clock, pageStart;
        int selected = -1, down = -1, aim = -1, pressed;
        bool holding, dragging, muted;
        Vector2 pointer, origin;
        int completed;
        float w, h, density, scale, ui, token;
        bool portrait;
        Vector2 center;
        readonly List<Control> controls = new List<Control>();
        readonly Vector2[] spots = new Vector2[16];
        AudioSource speaker;
        AudioClip go, win, loss, flip, tap;
        const int None = -1000;
        static readonly string[] TeamLabel = { "空地", "藍星", "紅三角", "紫菱形", "橘方塊" };

        [Serializable]
        public class Control
        {
            public int id;
            public string label;
            public float x,y,width,height;
            public Rect Bounds => new Rect(x,y,width,height);
        }

        [Serializable]
        public class View
        {
            public int level, stars, choice;
            public float width,height;
            public string page;
            public bool started, muted;
            public List<Control> controls;
        }

#if UNITY_WEBGL && !UNITY_EDITOR
        [DllImport("__Internal")] static extern float IslandRatio();
        [DllImport("__Internal")] static extern void IslandView(string json);
#endif
        void Awake()
        {
            Application.targetFrameRate = 60;
            Input.multiTouchEnabled = false;
#if UNITY_WEBGL && !UNITY_EDITOR
            WebGLInput.captureAllKeyboardInput = false;
            density = Mathf.Clamp(IslandRatio(),1,2);
#else
            density = 1;
#endif
            speaker = gameObject.AddComponent<AudioSource>();
            tap = Notes(.075f, 580);
            go = Notes(.07f, 436, 654);
            flip = Notes(.1f, 700, 920);
            win = Notes(.135f, 523, 659, 784, 1046);
            loss = Notes(.16f, 392, 330, 262);
            LoadArt();
            map = new SeaMap();
            completed = PlayerPrefs.GetInt(ProgressKey,0);
            muted = PlayerPrefs.GetInt(MuteKey,0)!=0;
            Load(Mathf.Clamp(PlayerPrefs.GetInt(LevelKey,0),0,Campaign.All.Length-1), false);
        }

        static AudioClip Notes(float seconds, params int[] hz)
        {
            const int rate = 22050;
            int n = (int)(rate*seconds);
            var samples = new float[n*hz.Length];
            for (int i=0; i<samples.Length; i++)
            {
                float t = (i%n)/(float)n;
                float phase = t*seconds*hz[i/n]*Mathf.PI*2;
                samples[i] = (Mathf.Sin(phase)+.16f*Mathf.Sin(phase*2))*Mathf.Sin(t*Mathf.PI)*(1-t)*.23f;
            }
            var clip = AudioClip.Create("Bell",samples.Length,1,rate,false);
            clip.SetData(samples,0);
            return clip;
        }

        void Play(AudioClip clip) { if (!muted) speaker.PlayOneShot(clip); }

        void Load(int level, bool save = true)
        {
            battle = new Battle(level);
            map.Load(battle);
            accumulator = 0;
            if (save)
            {
                PlayerPrefs.SetInt(LevelKey,level);
                PlayerPrefs.Save();
            }
            Show(Page.Game);
        }

        void Cancel()
        {
            holding = dragging = false;
            down = pressed = None;
            selected = aim = -1;
            dirty = true;
        }

        void Show(Page next)
        {
            page = next;
            pageStart = clock;
            Cancel();
            Layout();
        }

        bool unfinished => page==Page.Game && battle.Started;

        void Layout()
        {
            w = Screen.width/density;
            h = Screen.height/density;
            portrait = h > w*1.06f;
            ui = Mathf.Clamp(Mathf.Min(w/880,h/640),1,1.4f);
            float header = Mathf.Min(88*ui, h*.18f);
            float foot = battle.Level==0 ? Mathf.Min(65*ui,h*.16f) : Mathf.Min(28*ui,h*.07f);
            scale = Mathf.Min(w/(portrait?604:1010), (h-header-foot)/(portrait?1000:600));
            center = new Vector2(w/2,(h+header-foot)/2);
            token = Mathf.Max(51, Mathf.Min(104*ui,scale*(battle.Level<=2?103:battle.Level<=5?93:82)));
            for (int i=0;i<battle.Bases.Length;i++)
            {
                var pos = battle.Stage.Ports[i];
                var d = new Vector2(pos.X-500, pos.Y-300);
                spots[i] = center+(portrait?new Vector2(d.y,-d.x):d)*scale;
            }
            controls.Clear();
            float pad = Mathf.Clamp(w*.028f,10,34), r = 26*ui;
            float y = r + Mathf.Clamp(h*.029f,6,24);
            if (page==Page.Game)
            {
                Add(Menu, "選關，第"+(battle.Level+1)+"關",pad+72*ui,y,144*ui,2*r);
                Add(Restart,"重來",w-pad-3*r-10,y,2*r,2*r);
                Add(Pause,"暫停",w-pad-r,y,2*r,2*r);
                for (int i=0;i<battle.Bases.Length;i++)
                    Add(i,"",spots[i].x,spots[i].y,token,token);
            }
            else if (page==Page.Levels)
            {
                int cols = w<465 && h>440 ? 2 : 5;
                float cell = Mathf.Clamp((w-36)/cols,53,86*ui);
                float step = Mathf.Clamp((h-120)/(10/cols),52,79*ui);
                float top = h/2-step*(10/cols-1)/2+32*ui;
                Add(Close, "返回",w/2+cols*cell/2-26*ui,top-step/2-32*ui,50*ui,50*ui);
                for (int i=0;i<10;i++)
                    Add(Choose+i, "第"+(i+1)+"關"+(Cleared(i)?"，已過關":""), w/2+(i%cols-(cols-1)*.5f)*cell,
                        top+i/cols*step, Mathf.Max(48,cell-10*ui), Mathf.Max(48,step-10*ui));
            }
            else
            {
                float row = h/2 + Mathf.Min(68*ui,h*.21f);
                bool won = page==Page.Win, paused = page==Page.Pause;
                float gap = Mathf.Min(102*ui, (w-72)*.42f);
                float mid = w/2 + (paused?0:32*ui);
                bool last = won && battle.Level==9;
                Add(last?Restart:Menu,last?"重來":"選關",mid-gap,row,52*ui,52*ui);
                Add(paused?Close:won?Next:Restart,paused?"繼續":won?(last?"選關":"下一關"):"再試一次",mid,row,136*ui,56*ui);
                if (paused) Add(Sound,muted?"開啟音效":"關閉音效",mid+gap,row,52*ui,52*ui);
            }
            dirty = true;
        }

        bool Cleared(int index) => (completed & (1 << index)) != 0;
        void Add(int id,string label,float x,float y,float width,float height)
        {
            controls.Add(new Control{id=id,label=label,x=x-width/2,y=y-height/2,width=width,height=height});
        }

        int Hit(Vector2 pos)
        {
            foreach(var c in controls) if (c.id < 0 || c.id >= Choose)
                if(c.Bounds.Contains(pos)) return c.id;
            if (page!=Page.Game) return None;
            int best = -1;
            float dist = token*.51f;
            for (int i=0; i<battle.Bases.Length; i++)
            {
                float d = Vector2.Distance(spots[i],pos);
                if (d<dist) { best=i; dist=d; }
            }
            if (best >= 0) return best;
            for (int i=0; i<battle.Bases.Length; i++)
            {
                if (battle.Bases[i].Team==0) continue;
                var flag=spots[i]+new Vector2(.126f,-.62f)*token;
                if (Box(flag.x,flag.y,token*.62f,token*.55f).Contains(pos)) return i;
            }
            var v = (pos-center)/scale;
            int k = map.Hit(500+(portrait?-v.y:v.x),300+(portrait?v.x:v.y));
            return k>=0 ? k : None;
        }

        bool Available(int i) => i>=0 && i<battle.Bases.Length && battle.Bases[i].Team==1 && battle.Bases[i].Count>1;

        void Begin(Vector2 pos)
        {
            if (holding) Cancel();
            pointer = origin = pos;
            down = Hit(pos);
            holding = true;
            dragging = false;
            if (down<0 || down>=Choose) pressed=down;
            else if (selected<0 && Available(down)) { selected=down; Play(tap); dirty=true; }
        }

        void Move(Vector2 pos)
        {
            pointer = pos;
            if (!holding || down<0 || down>=Choose || selected<0) return;
            if (Vector2.Distance(origin,pos)>8) dragging=true;
            if (!dragging) return;
            var over=Hit(pos);
            aim = over>=0 && over!=selected ? over : -1;
        }

        void End(Vector2 pos)
        {
            if (!holding) return;
            Move(pos);
            holding=false;
            int target=Hit(pos), start=down;
            bool drag=dragging;
            down=pressed=None;
            dragging=false;
            aim=-1;
            if (start<0 || start>=Choose)
            {
                if (start==target && target!=None) Activate(target);
                else Cancel();
                return;
            }
            if (target<0 || (target==selected && drag)) Cancel();
            else if (target!=selected) Activate(target);
            else if (wasSelected==target) Cancel();
        }
        int wasSelected = -1;

        void Activate(int id)
        {
            if (id>=Choose) { Play(tap); Load(id-Choose); return; }
            switch(id)
            {
                case Menu: Play(tap); returnPage=page; Show(Page.Levels); break;
                case Pause: Play(tap); Show(Page.Pause); break;
                case Restart: Play(tap); Load(battle.Level); break;
                case Next:
                    Play(tap);
                    if (battle.Level<9) Load(battle.Level+1);
                    else { returnPage=Page.Win; Show(Page.Levels); }
                    break;
                case Close:
                    Play(tap);
                    Show(page==Page.Levels ? returnPage : Page.Game);
                    break;
                case Sound:
                    muted=!muted;
                    PlayerPrefs.SetInt(MuteKey,muted?1:0);
                    PlayerPrefs.Save();
                    Play(tap);
                    Layout();
                    break;
                default:
                    if (id<0 || id>=battle.Bases.Length || page!=Page.Game) return;
                    if (selected>=0)
                    {
                        if (battle.Send(1,selected,id)) Play(go);
                        Cancel();
                    }
                    else if(Available(id)) { selected=id; Play(tap); dirty=true; }
                    break;
            }
        }

        public void Click(int id)
        {
            foreach (var c in controls) if(c.id==id) { Activate(id); return; }
        }

        public void Blur()
        {
            Cancel();
            if (unfinished) Show(Page.Pause);
        }
        void OnApplicationFocus(bool focused) { if(!focused && battle!=null) Blur(); }

        void ReadPointer()
        {
            if (Input.GetKeyDown(KeyCode.Escape))
            {
                if (selected>=0) Cancel();
                else if(page==Page.Game) Show(Page.Pause);
                else if(page==Page.Pause || page==Page.Levels) Activate(Close);
            }
            bool start=Input.GetMouseButtonDown(0), stop=Input.GetMouseButtonUp(0);
            Vector2 pos=Input.mousePosition;
            if (Input.touchCount>0)
            {
                var t=Input.GetTouch(0);
                if(t.phase==TouchPhase.Canceled) {Cancel(); return;}
                start=t.phase==TouchPhase.Began;
                stop=t.phase==TouchPhase.Ended;
                pos=t.position;
            }
            pos=new Vector2(pos.x,Screen.height-pos.y)/density;
            if(start) {wasSelected=selected; Begin(pos);}
            if(holding) Move(pos);
            if(stop) End(pos);
        }

        bool dirty = true;
        void Update()
        {
            float elapsed = Mathf.Min(Time.unscaledDeltaTime,.2f);
            clock+=elapsed;
            if(Mathf.Abs(Screen.width/density-w)>.1f || Mathf.Abs(Screen.height/density-h)>.1f)
            {
                Cancel();
                Layout();
            }
            ReadPointer();
            if (unfinished)
            {
                accumulator+=elapsed;
                while (accumulator>=1f/Battle.Hz && page==Page.Game)
                {
                    accumulator-=1f/Battle.Hz;
                    int last=battle.Revision;
                    battle.Step();
                    if (battle.Tick%4==0) dirty=true;
                    if(battle.Revision!=last)
                    {
                        map.Paint(battle);
                        dirty=true;
                        if (battle.Bases[battle.LastCapture].Team==1) Play(flip);
                    }
                    if (selected>=0 && !Available(selected)) Cancel();
                    if (battle.Result==Result.Won)
                    {
                        completed |= 1 << battle.Level;
                        PlayerPrefs.SetInt(ProgressKey,completed);
                        PlayerPrefs.SetInt(LevelKey,Mathf.Min(9,battle.Level+1));
                        PlayerPrefs.Save();
                        Play(win);
                        Show(Page.Win);
                    }
                    else if(battle.Result==Result.Lost)
                    {
                        Play(loss);
                        Show(Page.Loss);
                    }
                }
            }
            if (dirty) Publish();
        }

        void Publish()
        {
            dirty=false;
#if UNITY_WEBGL && !UNITY_EDITOR
            foreach (var c in controls)
            {
                if (c.id<0 || c.id>=Choose) continue;
                var b=battle.Bases[c.id];
                c.label = TeamLabel[b.Team]+" "+b.Count+(c.id==selected?"，已選取":"");
            }
            IslandView(JsonUtility.ToJson(new View {level=battle.Level+1,stars=completed,choice=selected,
                width=w,height=h,page=page.ToString(),started=battle.Started,controls=controls,muted=muted}));
#endif
        }
    }
}
