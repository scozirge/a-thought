using System;
using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json;

namespace FriendLens.Editor
{
    public static class ClassroomCheck
    {
        static void Check(bool ok, string label) { if (!ok) throw new Exception(label); }

        public static void Run(QuestionBank bank)
        {
            var preset = new[] { "甲", "Darren", "垚妘" };
            var initial = HostClassroom.Open(bank, "", preset);
            Check(initial.View().names.SequenceEqual(preset) && initial.selected == 0, "預設名單照原順序建立");
            initial.selected = 1;
            initial.bindings["seat"] = 1;
            var reopened = HostClassroom.Open(bank, JsonConvert.SerializeObject(initial), new[] { "darren", "乙" });
            Check(reopened.students.Count == 4 && reopened.selected == 1 && reopened.bindings["seat"] == 1
                && reopened.students[1].name == "Darren", "重開及新增預設不重複、不改座位");
            reopened.Act(bank, new Intent { op = "start", round = reopened.revision });
            var active = HostClassroom.Open(bank, JsonConvert.SerializeObject(reopened), new[] { "丙" });
            Check(active.students.Count == 4 && active.View().expected == 0 && active.View().name == "Darren", "名單不等於出席人數");
            CheckRosterChanges(bank);
            CheckPartialReview(bank);
            CheckUnpublishedReview(bank);
            CheckAnonymousAudience(bank);
            CheckWeightedScores(bank);
            CheckPublishedVotes(bank);
            var room = HostClassroom.Open(bank, "");
            bool Act(string op, int value = 0, string name = null) => room.Act(bank,
                new Intent { op = op, value = value, nick = name, round = room.revision, turn = room.turn });
            void Go(string op, int value = 0, string name = null) => Check(Act(op, value, name), op);
            for (int i = 0; i < 5; i++) Go("add", name:"同學" + i);
            Check(!Act("review"), "未有人回答前不能驗收");
            foreach (var student in room.students) student.attended = true;
            for (int id = 0; id < 5; id++)
            {
                Go("select", id); Go("start");
                var seen = new HashSet<string>();
                for (int q = 0; q < 5; q++)
                {
                    var v = room.View();
                    Check(v.target == id && v.number == q + 1 && v.total == 5 && seen.Add(v.question.text), "每人五道不同的題目");
                    int options = v.question.choices.Length;
                    int answer = options - 1;
                    Check(v.question.text.StartsWith(v.name + " ") && room.View("audience").question.text == v.question.text
                        && !Act("choose", options), "手機與台下顯示同一人的問題、只接受題內選項");
                    Check(!room.View().canAdvance && !Act("reveal"), "上台同學先選自己的答案");
                    Go("choose", answer);
                    Check(room.View("audience").choice == -1 && room.View("audience").correct == -1 && room.View().canAdvance,
                        "台下尚未猜答時，只有房主能揭曉");
                    Check(!room.Vote(id, room.turn, answer) && !room.Vote((id + 1) % 5, room.turn - 1, 0), "排除本人與過期答題");
                    for (int peer = 0; peer < 5; peer++) if (peer != id)
                    {
                        int pick = id == 0 ? (answer + 1) % options : answer;
                        Check(room.Vote(peer, room.turn, pick) && !room.Vote(peer, room.turn, 0), "每人一票");
                    }
                    Go("reveal");
                    Check(room.View().correct == answer && room.View().percents.Length == options && room.View().percents.Sum() == 100, "一起揭曉");
                    if (id == 0 && q == 0)
                    {
                        var previous = Newtonsoft.Json.Linq.JObject.FromObject(room);
                        previous["phase"] = "roster";
                        var paused = HostClassroom.Open(bank, previous.ToString());
                        Check(paused.students[id].completed == 1 && paused.students[id].cards[0].answer == answer, "舊版換人後保留已揭曉的進度");
                        Go("roster");
                        Check(room.phase == "roster" && room.selected == 1 && room.students[id].completed == 1, "揭曉後換人會記下這題");
                        Go("select", id); Go("start");
                        Check(room.View().number == 2 && room.View().correct == -1, "再次上台接著下一題");
                    }
                    else Go("next");
                }
                Check(room.phase == "roster", "五題後交接");
            }
            Go("review");
            Check(room.review.Count == 25 && room.review.Select(p => (p.student,p.entry)).Distinct().Count() == 25, "均分所有姓名與題目配對");
            for (int i = 0; i < 25; i++)
            {
                var v = room.View();
                int answer = room.students[v.target].cards[room.review[i].entry].answer;
                Check(!Act("next") && !Act("choose", 0) && !Act("publish") && v.correct == -1 && v.scores == null && v.expected == 4, "驗收沿用第一輪答案，先公布當題，最後收卷");
                Check(!room.Vote(v.target, room.turn, answer) && !v.waiting.Contains(v.target), "不讓台上本人猜自己的答案");
                for (int peer = 0; peer < 5; peer++)
                    if (peer != v.target) Check(room.Vote(peer, room.turn, v.target == 0 ? answer : (answer + 1) % v.question.choices.Length), "每位台下同學都可以答");
                if (i == 7)
                {
                    room = HostClassroom.Open(bank, JsonConvert.SerializeObject(room));
                    var copy = HostClassroom.Open(bank, JsonConvert.SerializeObject(room));
                    int target = copy.View().target;
                    var kept = copy.review.Skip(copy.reviewIndex).Where(p => p.student != target).First();
                    string nextName = copy.students[kept.student].name;
                    int expectedIndex = copy.review.Take(i).Count(p => p.student != target);
                    Check(copy.Act(bank, new Intent { op = "remove-student", round = copy.revision, value = target, nick = copy.students[target].name })
                        && copy.review.Count == 20 && copy.reviewIndex == expectedIndex && copy.View().name == nextName
                        && copy.View().expected == 3 && HostClassroom.Open(bank, JsonConvert.SerializeObject(copy)).phase == "review",
                        "驗收中移除學生會跳過其題目並保留已考進度");
                }
                Check(room.View("audience").correct == -1 && room.View().percents == null && room.View().scores == null, "考試中不公開答案");
                Go("reveal");
                Check(room.View("audience").correct == answer && room.View().counts.Sum() == 4 && !room.Vote(0, room.turn, answer), "驗收只公布當題並停止收票");
                Go("next");
            }
            Check(room.phase == "sealed" && room.View("audience").scores == null, "等房主顯示結果");
            Go("publish");
            var after = room.View("audience").scores;
            Check(after[0].beforePercent == 0 && after[1].beforePercent == 100 && after.All(s => s.beforeTotal == 20), "同時公布課前百分比");
            Check(after[0].afterPercent == 100 && after[1].afterPercent == 0 && after.All(s => s.afterTotal == 20), "課後排除本人");
            var oldScores = JsonConvert.DeserializeObject<HostClassroom>(JsonConvert.SerializeObject(room));
            oldScores.phase = "before";
            var restoredScores = HostClassroom.Open(bank, JsonConvert.SerializeObject(oldScores));
            Check(restoredScores.phase == "after" && restoredScores.View().scores[0].afterPercent == 100, "舊版成績頁直接接回比較表");
            Go("finish"); Check(room.phase == "end", "全班結語");
            Check(!Act("restart") && !Act("reset-answers") && !Act("reset-answers", name:"清除"), "課程結束也需要完整確認文字");
            Go("reset-answers", name:"清除全部作答");
            Check(room.phase == "roster" && room.students.Count == 5 && room.review.Count == 0
                && room.students.All(s => s.completed == 0 && s.cards.Count == 0), "兩輪答案與成績一併清除");

            room = HostClassroom.Open(bank, "{\"version\":1,\"students\":[{\"name\":\"第 1 位同學\",\"history\":[]},{\"name\":\"小安\"}]}");
            Check(room.students.Count == 1 && room.students[0].name == "小安" && !room.View().canReview, "舊名單不捏造課前資料");
            Go("start");
            for (int i = 0; i < 5; i++) { Go("choose", 0); Go("reveal"); Go("next"); }
            Go("review");
            Check(!Act("next") && !Act("solo-reveal", 1), "舊版房主猜答操作不能產生選票");
            for (int i = 0; i < 5; i++) { Go("reveal"); Go("next"); }
            Check(room.students[0].cards.All(c => c.after.Count == 0), "房主直接公布第一輪答案");
            Go("publish");
            Check(room.View().scores[0].beforePercent == -1 && room.View().scores[0].afterPercent == -1, "尚無猜答不顯示為零分");

            var archived = new QuestionBank(System.IO.File.ReadAllText("Assets/FriendLens/Editor/questions-v1-round.txt"));
            var cards = room.students[0].cards;
            foreach (var card in cards) card.after[0] = 0; // Older single-phone reviews saved a guess by the subject.
            cards[0].question = archived.Items[0]; cards[0].answer = 0;
            var edited = cards[1].question;
            cards[1].question = new Question { text = edited.text, choices = edited.choices.Reverse().ToArray() };
            var current = cards.Skip(2).ToArray();
            string book = room.book;
            int oldTurn = room.turn;
            room.connection = new Session { book = book, code = "123456", host = true, lesson = true };
            room.bindings["seat"] = 0;
            room = HostClassroom.Open(bank, JsonConvert.SerializeObject(room));
            cards = room.students[0].cards;
            Check(room.book == book && room.connection.code == "123456" && room.bindings["seat"] == 0
                && room.phase == "play" && room.View().number == 4 && room.turn == oldTurn + 1, "舊考卷回到需要補答的同學，保留座位");
            Check(cards.All(c => bank.IndexOf(c.question) >= 0) && cards.Select(c => c.question.text).Distinct().Count() == 5
                && cards.Take(3).Select(c => c.question.text).SequenceEqual(current.Select(c => c.question.text))
                && cards.Take(3).All(c => c.after.Count == 1) && cards.Skip(3).All(c => c.answer == -1 && !c.shown && c.after.Count == 0),
                "舊題及改過選項的題目移除，保留現行題答案及投票");
            for (int i = 0; i < 2; i++) { Go("choose", 0); Go("reveal"); Go("next"); }
            Go("review");
            Check(room.reviewIndex == 3 && room.View().number == 4, "已答過的有效姓名與題目不重考");
            for (int i = 0; i < 2; i++) { Go("reveal"); Go("next"); }
            Check(room.phase == "sealed", "補答完即可顯示成果");
        }

        static void CheckUnpublishedReview(QuestionBank bank)
        {
            var room = HostClassroom.Open(bank, "", new[] { "昕倫" });
            bool Act(string op, int value = 0) => room.Act(bank,
                new Intent { op = op, value = value, turn = room.turn, round = room.revision });
            string guest = Guid.NewGuid().ToString("N");
            room.SetAudience(new[] { guest });
            Check(Act("start"), "準備三題舊課程");
            for (int i = 0; i < 3; i++)
                Check(Act("choose") && Act("reveal") && Act(i < 2 ? "next" : "roster"), "建立已答的第一輪題目");
            Check(Act("review") && Act("reveal") && Act("next") && room.VoteAudience(guest, room.turn, 1),
                "驗收第一題零票公布，第二題收到一張錯票但尚未公布");
            string pending = room.View().question.text;
            var obsolete = room.review[2];
            room.students[obsolete.student].cards[obsolete.entry].question =
                new Question { text = "已下架的題目", choices = new[] { "甲", "乙", "丙" } };
            var old = Newtonsoft.Json.Linq.JObject.FromObject(room);
            foreach (var card in old.SelectTokens("students[*].cards[*]").Cast<Newtonsoft.Json.Linq.JObject>())
                card.Remove("reviewShown");
            room = HostClassroom.Open(bank, old.ToString());
            Check(room.phase == "play" && Act("roster") && Act("review") && room.review.Count == 2
                && room.reviewIndex == 1 && room.View().question.text == pending && room.View().correct == -1,
                "接回舊題庫時只跳過已公布的題目，台下離線也不會自動交卷");
            Check(room.View(guest).choice == 1 && Act("reveal") && room.View().counts[1] == 1
                && Act("next") && Act("publish") && room.View().scores.Single().afterTotal == 1,
                "房主仍可公布待揭曉的錯票，收卷後只算一次");
        }

        static void CheckAnonymousAudience(QuestionBank bank)
        {
            string first = Guid.NewGuid().ToString("N"), second = Guid.NewGuid().ToString("N");
            var room = HostClassroom.Open(bank, "", new[] { "小晴", "小安" });
            bool Act(string op, int value = 0) => room.Act(bank, new Intent { op = op, value = value, turn = room.turn, round = room.revision });
            // An old named guest already voted before the host refreshed into the anonymous version.
            room.bindings[first] = 1;
            Check(Act("start") && Act("choose", 1) && room.Vote(1, room.turn, 0), "保留舊版正在作答的題目");
            room.SetAudience(new[] { first, second });
            Check(room.View(first).choice == 0 && !room.VoteAudience(first, room.turn, 1) && room.View().expected == 2,
                "接回舊票只計一次");
            Check(room.VoteAudience(second, room.turn, 1) && !room.VoteAudience(second, room.turn, 0), "匿名裝置每題一票");
            room = HostClassroom.Open(bank, JsonConvert.SerializeObject(room));
            room.SetAudience(new[] { second });
            Check(room.View(second).choice == 1 && room.View().expected == 2 && Act("reveal") && room.View().counts[1] == 1,
                "房主重開保留匿名票和離線前的票");
            Check(Act("roster") && Act("review") && room.View().canAdvance && room.View(second).canVote,
                "一台台下裝置也能驗收，不會切換為房主單人作答");
            Check(room.VoteAudience(second, room.turn, 1) && Act("reveal") && Act("next") && Act("publish"), "匿名驗收收卷");
            var score = room.View().scores.Single();
            Check(score.beforePercent == 50 && score.afterPercent == 100, "匿名答對率與了解度按實際票數計算");
            room = HostClassroom.Open(bank, "", new[] { "小晴" });
            room.SetAudience(new[] { first, second });
            Check(Act("start") && Act("choose", 2) && Act("reveal") && room.View().counts.Sum() == 0
                && !room.VoteAudience(first, room.turn, 2), "兩人都未答也能揭曉，之後的票不計");
            Check(Act("roster") && Act("review") && Act("reveal") && room.View(second).correct == 2
                && room.View().counts.Sum() == 0 && !room.VoteAudience(second, room.turn, 2), "驗收零票也能公布真實答案");
            room = HostClassroom.Open(bank, JsonConvert.SerializeObject(room));
            Check(room.View().correct == 2 && Act("next") && Act("publish") && room.View().scores[0].afterPercent == -1, "接回空票結果後可收卷");
        }

        static void CheckWeightedScores(QuestionBank bank)
        {
            string ticket = Guid.NewGuid().ToString("N");
            var room = HostClassroom.Open(bank, "", new[] { "昕倫", "小晴" });
            bool Act(string op, int value = 0) => room.Act(bank, new Intent { op = op, value = value, turn = room.turn, round = room.revision });
            room.SetAudience(new[] { ticket });
            Check(Act("start") && Act("choose", 0) && room.Vote(1, room.turn, 0) && room.VoteAudience(ticket, room.turn, 0)
                && Act("reveal") && room.View().counts[0] == 2 && Act("next"), "第一題兩人都猜對");
            Check(Act("choose", 1) && room.VoteAudience(ticket, room.turn, 0) && Act("reveal") && room.View().counts[0] == 1
                && Act("roster") && Act("review"), "第二題一人猜錯");
            for (int i = 0; i < 2; i++)
            {
                var pair = room.review[room.reviewIndex];
                var card = room.students[pair.student].cards[pair.entry];
                card.after[pair.student] = 2; // Simulate a saved vote from an older host.
                room = HostClassroom.Open(bank, JsonConvert.SerializeObject(room));
                room.SetAudience(new[] { ticket });
                Check(room.View().received == 0 && !Act("choose", 2), "舊房主的答案不算台下票，也不能改正解");
                int expected = pair.entry == 0 ? 1 : 0;
                if (expected == 1) Check(room.VoteAudience(ticket, room.turn, card.answer), "台下送出驗收選票");
                Check(Act("reveal") && room.View().correct == card.answer && room.View().counts.Sum() == expected
                    && room.View().counts[card.answer] == expected && Act("next"), "揭曉沿用第一輪答案，只計實際台下票");
            }
            Check(Act("publish"), "公布每位同學的了解度");
            var score = room.View(ticket).scores.Single();
            Check(score.beforeRight == 2 && score.beforeTotal == 3 && score.beforePercent == 67
                && score.afterRight == 1 && score.afterTotal == 1 && score.afterPercent == 100, "用每輪所有有效猜答計算了解度");
        }

        static void CheckPublishedVotes(QuestionBank bank)
        {
            var room = HostClassroom.Open(bank, "", new[] { "小晴", "昕倫", "小安" });
            bool Act(string op, int value = 0, string nick = null) => room.Act(bank,
                new Intent { op = op, value = value, nick = nick, turn = room.turn, round = room.revision });
            Check(Act("select", 1) && Act("start") && Act("choose", 2) && room.Vote(0, room.turn, 0)
                && room.Vote(2, room.turn, 2) && Act("reveal") && room.View().counts[0] == 1, "課前揭曉一張錯票");
            Check(Act("roster") && Act("review") && room.Vote(0, room.turn, 1) && room.Vote(2, room.turn, 2)
                && Act("reveal") && room.View().counts[1] == 1, "驗收揭曉一張錯票");
            var old = Newtonsoft.Json.Linq.JObject.FromObject(room);
            foreach (var card in old.SelectTokens("students[*].cards[*]").Cast<Newtonsoft.Json.Linq.JObject>())
            {
                card.Remove("publishedBefore");
                card.Remove("publishedAfter");
            }
            room = HostClassroom.Open(bank, old.ToString());
            Check(Act("next") && Act("publish") && Act("remove-student", 0, "小晴"), "舊版已揭曉的課程接回後可調整名單");
            room = HostClassroom.Open(bank, JsonConvert.SerializeObject(room));
            var row = room.View().scores.Single();
            var detail = row.questions.Single();
            Check(row.name == "昕倫" && row.beforeRight == 1 && row.beforeTotal == 2 && row.afterRight == 1 && row.afterTotal == 2
                && detail.beforeTotal == 2 && detail.afterTotal == 2 && room.View("guest").scores.Single().questions == null,
                "兩輪公布過的錯票都保留，逐題票數只在房主本機提供");
        }

        static void CheckPartialReview(QuestionBank bank)
        {
            var room = HostClassroom.Open(bank, "", new[] { "甲", "乙", "丙", "丁", "缺席" });
            bool Act(string op, int value = 0) => room.Act(bank, new Intent { op = op, value = value, round = room.revision, turn = room.turn });
            Check(Act("select", 4) && Act("start") && Act("roster") && !room.View().canReview, "只翻開題目也不列入出席和驗收");
            for (int id = 0; id < 4; id++)
            {
                Check(Act("select", id) && Act("start"), "上台");
                for (int q = 0; q < (id == 3 ? 4 : 5); q++)
                {
                    Check(Act("choose", 1), "保存台上答案");
                    if (id == 3 && q == 3) { Check(Act("roster"), "已有答案也可先換人"); break; }
                    for (int voter = 0; voter < 4; voter++)
                        if (voter != id) Check(room.Vote(voter, room.turn, 0), "出席同學猜答");
                    Check(Act("reveal") && Act("next"), "不等待缺席者");
                }
            }
            Check(room.View().total == 19 && room.View().subjects == 4 && room.View().canReview && Act("review"), "四位上台者共十九題");
            var counts = new int[4];
            var seen = new HashSet<(int,int)>();
            for (int i = 0; i < 19; i++)
            {
                var v = room.View();
                var pair = room.review[room.reviewIndex];
                Check(v.expected == 3 && v.total == 19 && pair.student < 4 && seen.Add((pair.student,pair.entry)), "只驗收有效、不重複的配對");
                counts[pair.student]++;
                Check(counts.Max() - counts.Min() <= 1, "驗收依人平均輪抽");
                for (int voter = 0; voter < 4; voter++)
                    if (voter != pair.student) Check(room.Vote(voter, room.turn, 1), "台下出席學生完成驗收");
                if (i == 7) room = HostClassroom.Open(bank, JsonConvert.SerializeObject(room));
                Check(Act("reveal") && Act("next"), "驗收進度可接回");
            }
            Check(counts.SequenceEqual(new[] {5,5,5,4}) && room.phase == "sealed" && Act("publish") && room.View().scores.Length == 4, "十九題收卷排除缺席者");
        }

        static void CheckRosterChanges(QuestionBank bank)
        {
            string[] names = { "甲", "乙", "Darren" };
            var practice = HostClassroom.Open(bank, "", names, true);
            Check(practice.Act(bank, new Intent { op = "remove-student", value = -1, nick = "乙" }) && practice.students.Count == 0
                && practice.turn == 0 && practice.removedPresets.SequenceEqual(new[] { "乙" }), "試玩可移除尚未上台的預設姓名");
            var room = HostClassroom.Open(bank, "", names);
            bool Act(string op, int value = 0, string nick = null) => room.Act(bank,
                new Intent { op = op, value = value, nick = nick, round = room.revision, turn = room.turn });
            room.connection = new Session { host = true, lesson = true, book = room.book, code = "123456" };
            room.bindings["middle"] = 1; room.bindings["last"] = 2;
            Check(Act("start") && Act("choose", 0) && room.Vote(1, room.turn, 1) && room.Vote(2, room.turn, 2), "建立移除前的真實票數");
            int oldTurn = room.turn;
            Check(!Act("remove-student", 1, "甲") && !Act("reset-answers", nick:"清除全部作答 "), "錯人或錯字不變更紀錄");
            Check(Act("remove-student", 1, "乙") && room.View().expected == 1 && room.View().received == 1
                && !room.bindings.ContainsKey("middle") && room.bindings["last"] == 1
                && !room.Vote(1, oldTurn, 1) && Act("reveal") && room.View().counts[2] == 1, "移除投票者後保留正確的人與票");
            Check(Act("remove-student", 0, "甲") && room.phase == "roster" && room.View().name == "Darren", "移除台上學生後交接");
            Check(Act("reset-answers", nick:"清除全部作答") && room.connection.code == "123456" && room.bindings["last"] == 0, "重置保留原房與剩餘座位");
            room = HostClassroom.Open(bank, JsonConvert.SerializeObject(room), names);
            Check(room.View().names.SequenceEqual(new[] { "Darren" }) && room.removedPresets.SequenceEqual(new[] { "乙", "甲" }), "重新載入不補回已移除姓名");
            Check(Act("remove-student", 0, "Darren") && !Act("start") && !room.View().canStart && !room.View().canReview, "名單可清空");
            room = HostClassroom.Open(bank, JsonConvert.SerializeObject(room), names);
            Check(!room.View().names.Any() && Act("add", nick:"甲") && !room.removedPresets.Contains("甲") && Act("start"), "重新新增後從第一題開始");
        }
    }
}
