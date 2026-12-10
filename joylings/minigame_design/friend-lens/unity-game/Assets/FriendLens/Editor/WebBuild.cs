using System;
using System.IO;
using System.Linq;
using Newtonsoft.Json;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace FriendLens.Editor
{
    public static class WebBuild
    {
        static void Expect(bool good, string test) { if (!good) throw new Exception(test); }

        public static void Check()
        {
            var bank = new QuestionBank(File.ReadAllText("Assets/Resources/questions.txt"));
            Expect(bank.Items.Length >= HostClassroom.BatchSize && bank.Items.All(q => q.text.Contains("{name}")), "每題帶入上台同學姓名");
            CheckHandset(bank);
            ClassroomCheck.Run(bank);
            var room = new RoomBook();
            for (int i = 1; i <= 4; i++) room.Arrive("ticket" + i, "朋友" + i);
            Expect(room.Start(bank, 2), "上台");
            int optionCount = room.roundQuestion.choices.Length, lastChoice = optionCount - 1;
            Expect(!room.Choose(2, 1, optionCount) && room.Choose(2, 1, lastChoice) && room.Choose(1, 1, 0), "私下投票");
            var hidden = room.View(bank, 3);
            Expect(hidden.correct == -1 && hidden.myChoice == -1 && hidden.counts == null && hidden.percents == null, "揭曉前不公開選項");
            Expect(!room.Choose(1, 1, lastChoice) && !room.Choose(3, 0, 1), "重送及舊題不能改票");
            room.online.Remove(2);
            var recovered = JsonConvert.DeserializeObject<RoomBook>(JsonConvert.SerializeObject(room));
            foreach (var seat in room.seats) recovered.Arrive(seat.ticket, seat.nick);
            recovered.Arrive("late", "旁聽");
            Expect(!recovered.Choose(5, 1, 1), "晚加入下一題才作答");
            Expect(recovered.Choose(3, 1, 1) && recovered.Choose(4, 1, 2), "重載後接續同題");
            var result = recovered.View(bank, 5);
            Expect(result.correct == lastChoice && result.counts.Length == optionCount && result.counts.Take(3).SequenceEqual(new[] { 1, 1, 1 })
                && result.percents.Take(3).SequenceEqual(new[] { 34, 33, 33 }) && result.percents.Sum() == 100, "本人票排除及百分比總和");
            Expect(recovered.Next() == 3 && recovered.Start(bank, 3), "輪替");
            Expect(!recovered.Reveal() && recovered.Choose(3, 2, 2) && recovered.Reveal()
                && recovered.View(bank, 5).counts.Sum() == 0 && !recovered.Choose(5, 2, 1), "主角選好就能以零票揭曉並停止收票");
            Expect(recovered.Start(bank, 3) && recovered.Choose(3, 3, 2) && recovered.Choose(5, 3, 1), "下一題重新收票");
            Expect(recovered.Reveal() && recovered.View(bank, 5).percents[1] == 100, "只算已投票");
            var ids = bank.Deal(-1);
            Expect(ids.Count == bank.Items.Length && ids.Distinct().Count() == ids.Count, "題目洗牌不重複");
            // Retire an obsolete round before rendering, including saves that only have an old index.
            recovered.question = 90; recovered.deck = new System.Collections.Generic.List<int> { 99, 45 };
            recovered.roundQuestion = new Question { topic = "舊題", text = "想玩什麼？", choices = new[] { "甲", "乙", "丙", "丁" } };
            int obsolete = recovered.round, speaker = recovered.speaker;
            recovered.RestoreQuestions(bank);
            var replacement = recovered.View(bank, 1);
            Expect(recovered.round == obsolete + 1 && recovered.speaker == speaker && recovered.ballots.Count == 0
                && !recovered.revealed && bank.IndexOf(replacement.question, replacement.speakerName) >= 0
                && !recovered.Choose(1, obsolete, 0), "舊房間即刻換成指定題，不收過期票");
            recovered.RestoreQuestions(bank);
            Expect(recovered.round == replacement.round, "續玩保留已換好的題目");
            recovered.roundQuestion = null;
            recovered.RestoreQuestions(bank);
            Expect(recovered.round == replacement.round + 1 && bank.IndexOf(recovered.roundQuestion) >= 0, "只有索引的舊題重新抽");
            Debug.Log("FRIEND_LENS_CHECKED " + bank.Items.Length);
        }

        static void CheckHandset(QuestionBank bank)
        {
            var game = new HandsetGame();
            var seen = new System.Collections.Generic.HashSet<int>();
            for (int turn = 1; turn <= bank.Items.Length; turn++)
            {
                Expect(game.Next(bank, turn - 1) && game.turn == turn && game.choice == -1, "換下一位時清空答案");
                Expect(seen.Add(game.question) && game.CanResume(bank), "單機題庫抽完才重複");
            }
            int current = game.turn, last = game.question;
            int finalOption = bank.Items[last].choices.Length - 1;
            Expect(game.Choose(bank, current, 0) && game.Choose(bank, current, finalOption) && game.choice == finalOption, "點選與改選");
            Expect(!game.Choose(bank, current, finalOption + 1) && !game.Choose(bank, current - 1, 1) && !game.Next(bank, current - 1), "舊題操作無效");
            var restored = JsonConvert.DeserializeObject<HandsetGame>(JsonConvert.SerializeObject(game));
            restored.RestoreChoice(bank);
            Expect(restored.CanResume(bank) && restored.question == last && restored.choice == finalOption, "回到當題選擇");
            restored.choiceKey = null;
            restored.RestoreChoice(bank);
            Expect(restored.turn == current && restored.question == last && restored.choice == -1, "換題庫後保留學生並重新選答案");
            Expect(restored.Next(bank, current) && restored.question != last && restored.choice == -1, "洗牌交接");
        }

        public static void Build()
        {
            Check();
            const string path = "Assets/FriendLens/Scenes/Table.unity";
            if (!File.Exists(path))
            {
                Directory.CreateDirectory(Path.GetDirectoryName(path));
                var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
                var camera = new GameObject("Camera").AddComponent<Camera>();
                camera.orthographic = true; camera.clearFlags = CameraClearFlags.SolidColor;
                camera.backgroundColor = new Color(1f, .96f, .86f);
                new GameObject("FriendTable").AddComponent<FriendTable>();
                EditorSceneManager.SaveScene(scene, path);
            }
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(path, true) };
            PlayerSettings.companyName = "AThought"; PlayerSettings.productName = "Friend Lens";
            PlayerSettings.bundleVersion = "0.9.5"; PlayerSettings.WebGL.template = "PROJECT:FriendLens";
            PlayerSettings.runInBackground = true; PlayerSettings.SplashScreen.show = false;
            PlayerSettings.colorSpace = ColorSpace.Gamma;
            PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Disabled;
            PlayerSettings.WebGL.decompressionFallback = false; PlayerSettings.WebGL.dataCaching = true;
            PlayerSettings.WebGL.nameFilesAsHashes = true; PlayerSettings.WebGL.initialMemorySize = 64;
            PlayerSettings.WebGL.maximumMemorySize = 384;
            PlayerSettings.SetManagedStrippingLevel(NamedBuildTarget.WebGL, ManagedStrippingLevel.Low);
            PlayerSettings.SetIl2CppCompilerConfiguration(NamedBuildTarget.WebGL, Il2CppCompilerConfiguration.Release);
            var report = BuildPipeline.BuildPlayer(new[] { path }, Path.GetFullPath("../artifacts/UnityWeb"), BuildTarget.WebGL, BuildOptions.None);
            if (report.summary.result != BuildResult.Succeeded) throw new Exception("Unity WebGL 建置失敗");
        }
    }
}
