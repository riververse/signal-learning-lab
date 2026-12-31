package io.github.riververse.reader;

import java.nio.file.*;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.*;

/** 使用已编译的阅读器类在本机 JVM 上执行，无需联网和签名。 */
public final class ReminderTest {
    static int checks;
    static void ok(boolean b, String name) { if (!b) throw new AssertionError(name); checks++; }
    static String read(Path file) throws Exception { return new String(Files.readAllBytes(file), StandardCharsets.UTF_8); }
    public static void main(String[] args) throws Exception {
        Path base = Paths.get(args.length == 0 ? "." : args[0]);
        ReminderKind r=ReminderKind.RADAR, w=ReminderKind.WEEK;
        ZonedDateTime time = ZonedDateTime.parse("2026-12-29T06:59:58+08:00[Asia/Shanghai]");
        Set<Integer> ids=new HashSet<>();Set<String> channels=new HashSet<>();
        for(ReminderKind k:ReminderKind.values()) {
            ok(ids.add(k.id) && channels.add(k.channel),k.label);
            ok(ReminderKind.forId(k.id)==k,"kind");
            ok(RiverSites.isInternal(k.page(k == ReminderKind.UPDATE ? "3" : k.edition(time))),"internal");
            for(int i:new int[]{0,1,421,819,1439}) {
                ZonedDateTime t=k.next(time,i,7);
                ok(t.isAfter(time) && t.getHour()*60+t.getMinute()==i && t.getSecond()==0, "custom time");
                ok(k.due(t,i,7),"eligible");
                ok(k!=w || t.getDayOfWeek()==DayOfWeek.SUNDAY,"Sunday");
                ok(k.next(t,i,7).equals(t.plusDays(k==w?7:1)), "one per slot");
            }
        }
        ok(ids.size()==5,"five kinds");
        // 只使用合成票据，分别覆盖冷/热启动共用的路由判定、过期票据和停用后的点击。
        String token = UUID.randomUUID().toString();
        for (ReminderKind kind : ReminderKind.values()) {
            String key = kind == ReminderKind.UPDATE ? "3" : kind.edition(time);
            ok(kind.page(key).equals(ReminderKind.tap(kind.id,token,token,false,true,key)), "同一期点击");
            ok(ReminderKind.tap(kind.id,null,token,false,true,key)==null, "已消费的票据不可重放");
            ok(ReminderKind.tap(kind.id,token,UUID.randomUUID().toString(),false,true,key)==null,"旧票据被替换");
            ok(ReminderKind.tap(kind.id,token,token,false,false,key)==null, "已关闭的提醒");
            ok(ReminderKind.tap(kind.id,token,token,false,true,"https://example.org")==null,"外部地址");
            ok((ReminderKind.tap(kind.id,token,token,true,true,key)==null) == kind.requiresNetwork(),"隔离包");
        }
        ok(RiverSites.REMINDERS.equals(ReminderKind.tap(ReminderKind.TEST_ID,token,token,true,false,"")), "测试通知");
        ok(ReminderKind.tap(999,token,token,false,true,"3")==null,"未知栏目");
        ok(ReminderKind.tap(ReminderKind.TEST_ID,"","",false,false,"")==null,"空票据");
        ok(r.next(time,420,7).equals(time.plusSeconds(2)), "slot 07:00");
        ok(!r.due(time,420,7) && r.due(time.plusSeconds(2),420,7),"not early");
        ok(!w.due(time,1,7),"not Sunday");
        ok(w.next(time,540,1).toLocalDate().toString().equals("2027-01-04"), "year rollover");
        ok(w.edition(time).equals(w.edition(time.plusDays(5))),"stable week");
        ok(!w.edition(time).equals(w.edition(time.plusDays(6))),"week rollover");
        ok(r.edition(time.withZoneSameInstant(ZoneId.of("America/New_York"))).equals("2026-12-29"), "editorial timezone");
        ok(ReminderKind.LEARN.edition(time.withZoneSameInstant(ZoneId.of("America/New_York"))).equals("2026-12-28"),"local timezone");
        ok(r.next(ZonedDateTime.parse("2026-03-08T01:20:00-05:00[America/New_York]"),150,1).getHour()==3,"DST gap");
        ok(r.page("2026-02-29")==null && r.page("../index")==null && r.page(null)==null,"invalid date");
        ok(r.page("2026-12-29").endsWith("radar/2026-12-29.html"),"pinned issue");
        ok(ReminderKind.UPDATE.page("3").equals(RiverSites.CHECK_UPDATE),"update");
        ok(ReminderKind.LEARN.page("2026-12-30").endsWith("#daily-study"),"recommend");
        ok(ReminderKind.MIND.page("2026-12-30").endsWith("#daily-cognition"),"mind");
        ok(w.page("2026-12-28").endsWith("#learning-now"),"weekly");
        ReminderKind update = ReminderKind.UPDATE;
        for (ReminderKind k : ReminderKind.values()) {
            String issue = k == update ? "10" : k.edition(time);
            ok(k.fresh(issue, "") && !k.fresh(issue, issue), "一期一次");
            ok(k.active(false,true,5,5) && !k.active(false,true,4,5),"回调代次失效");
            ok(!k.active(false,false,5,5),"开关关闭");
            ok(k.active(true,true,5,5) == (k != update && k != r),"隔离渠道");
            ok(k.page("https://invalid.example") == null, "外部链接");
        }
        ok(ReminderKind.forId(0) == null && ReminderKind.forId(46) == null,"非法栏目");
        ok(update.fresh("10","9") && !update.fresh("9","10"), "版本数值比较");
        for (String bad : new String[]{null,"-1","0","10.0","00010","2147483648","1/a"}) {
            ok(!update.fresh(bad,"") && update.page(bad) == null,"版本格式");
        }
        ok(!r.fresh("2026-12-28","2026-12-29") && r.fresh("2026-12-30","2026-12-29"),"日期回拨");
        ok(!r.fresh("0000-03-12","") && r.page("2028-02-29") != null,"闰年和零年");
        ZonedDateTime sunday = ZonedDateTime.parse("2027-01-03T20:00:00-05:00[America/New_York]");
        ok(w.edition(sunday).equals("2026-12-28") && w.edition(sunday.plusHours(4)).equals("2027-01-04"),"本机跨周");
        ok(r.edition(sunday).equals("2027-01-04"),"日报北京已跨天");
        ok(r.retryMillis(time,1) == 900000 && r.retryMillis(time,2) == 1800000
                && r.retryMillis(time,3) == 3600000 && r.retryMillis(time,4) == 7200000,"失败退避");
        ok(r.retryMillis(time,11) == 0 && w.retryMillis(time,1) == 0,"补查上限和本地任务");
        ok(r.retryMillis(time.withHour(23),1) == 0,"手机跨日停止补查");
        ok(r.retryMillis(sunday.withHour(10).withMinute(55),1) == 0,"北京换刊停止补查");
        ok(update.retryMillis(sunday.withHour(10).withMinute(55),1) > 0,"版本不依赖北京时区");
        ZonedDateTime overlap = ZonedDateTime.parse("2026-11-01T01:29:00-04:00[America/New_York]");
        ok(r.next(overlap,90,7).equals(overlap.plusMinutes(1)) &&
                r.next(overlap.plusMinutes(1),90,7).getDayOfMonth()==2,"夏令时重复一小时只排一次");
        // 仅测试输入，不向通知或网站写入虚构日报。
        String date = "2026-12-29";
        String meta = "<meta name=\"river-issue\" content=\""+date+"\">";
        String dev = "<article id=\"story-1\" class=\"dev\"><p>栏目甲正文</p></article>";
        String hardware = "<article id=\"story-2\" class=\"embedded\">栏目乙正文</article>";
        String pair = dev + hardware;
        String end = "</html>";
        String html = "<html>" + meta + pair + end;
        ok(IssueCheck.pairs(html,date)==1,"两栏各一条");
        ok(IssueCheck.pairs(meta + pair + pair.replace("-1","-3").replace("-2","-4") + end,date)==2,"两栏各两条");
        ok(IssueCheck.pairs(html,"2026-12-28")==0,"错期");
        for (String broken : new String[]{"",null,meta+dev+end,meta+pair,meta+pair+pair+end,
                meta+meta+pair+end,html.replace("栏目甲正文",""),html.replace("embedded","dev"),
                html.replace("</article>",""), "<!--"+meta+"-->"+pair+end,meta+"<script>"+pair+"</script>"+end}) {
            ok(IssueCheck.pairs(broken,date)==0,"缺栏、重复、空白、注释脚本或截断");
        }
        int archives = 0;
        for (String day: new String[]{"2026-12-28","2026-12-29"}) {
            Path local = base.resolve("start/radar/"+day+".html");
            if (!Files.isRegularFile(local)) continue;
            String text = read(local);
            ok(IssueCheck.pairs(text,day)>0,"存档正文");
            ok(IssueCheck.pairs(text,"2026-12-30")==0,"存档错期");
            archives++;
        }
        System.out.println("River reminder JVM: "+checks+" checks passed. Local archive samples: "+archives
                + (archives == 0 ? " (fixtures only)" : ""));
    }
}
