using System;

namespace Island
{
    // 角色編號與座位編號分開。兩組的狗共用同一個編號和隊色。
    public static class Roster
    {
        public const int Dog=3;
        public static readonly int[] Animals={1,Dog,8,4,7};
        public static readonly int[] Zodiac={9,10,11,2,12,5,13,14,15,16,Dog,6};
        public static readonly string[] Labels={
            "空地","藍貓","紅兔","紫狗","橘獅","綠蛇","粉豬","青企鵝","棕熊",
            "灰鼠","靛牛","橙虎","翠龍","栗馬","黃羊","桃猴","朱雞"
        };
        public static int Count => Labels.Length-1;
        public static bool Valid(int animal) => animal>0 && animal<=Count;
        public static bool IsZodiac(int animal) => Array.IndexOf(Animals,animal)<0;

        public static byte[] Solo(int animal,bool zodiac)
        {
            var group=zodiac?Zodiac:Animals;
            if(Array.IndexOf(group,animal)<0) throw new ArgumentOutOfRangeException(nameof(animal));
            var choices=new byte[group.Length+1];
            choices[1]=(byte)animal;
            int next=2;
            foreach(int other in group) if(other!=animal) choices[next++]=(byte)other;
            return choices;
        }
    }
}
