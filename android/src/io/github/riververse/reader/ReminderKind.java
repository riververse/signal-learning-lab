package io.github.riververse.reader;

import java.time.LocalDate;
import java.time.ZonedDateTime;
import java.time.ZoneId;
import java.time.Duration;
import java.time.DayOfWeek;
import java.time.temporal.TemporalAdjusters;

/** 手机本地时钟决定每天和每周的提醒窗口，只有日报存档按北京时间换刊。 */
enum ReminderKind {
    RADAR(41, "工程日报", 7, "当天 AI 工具与嵌入式工程文章等量发布后提醒，未发布时会稍后重试。"),
    MIND(42, "每日认知课", 10, "接着看未完成的认知课，再读下一篇。提醒不会展示答案。"),
    LEARN(43, "每日学习推荐", 20, "打开时按你的阅读进度，直接进入推荐课文。"),
    WEEK(44, "行业周报", 9, "在选定日打开本周观察和行业前沿，每周至多一次。"),
    UPDATE(45, "APP 版本更新", 12, "每天在这个时间检查版本，仅发现新版时提醒。");

    static final ZoneId SHANGHAI = ZoneId.of("Asia/Shanghai");
    static final int TEST_ID = 90;
    final String label, description, channel;
    final int id, defaultMinute;

    ReminderKind(int id, String label, int hour, String description) {
        this.id = id;
        this.label = label;
        this.description = description;
        this.defaultMinute = hour * 60;
        this.channel = "river.notify." + id;
    }

    static ReminderKind forId(int id) {
        for (ReminderKind k : values()) if (k.id == id) return k;
        return null;
    }

    boolean requiresNetwork() { return this == RADAR || this == UPDATE; }
    boolean canSchedule(boolean isolated) { return !isolated || !requiresNetwork(); }

    /** 任务每次只排下一次，按日期构造本地时间，跨夏令时仍保持相同钟点。 */
    ZonedDateTime next(ZonedDateTime now, int minute, int weekday) {
        LocalDate day = now.toLocalDate();
        if (this == WEEK) day = day.with(TemporalAdjusters.nextOrSame(DayOfWeek.of(weekday)));
        ZonedDateTime at = day.atTime(minute / 60, minute % 60).atZone(now.getZone());
        if (at.isAfter(now)) return at;
        return day.plusDays(this == WEEK ? 7 : 1).atTime(minute / 60, minute % 60).atZone(now.getZone());
    }

    boolean due(ZonedDateTime now, int minute, int weekday) {
        return (this != WEEK || now.getDayOfWeek().getValue() == weekday)
                && !now.isBefore(now.toLocalDate().atTime(minute / 60, minute % 60).atZone(now.getZone()));
    }

    String edition(ZonedDateTime now) {
        if (this == RADAR) return now.withZoneSameInstant(SHANGHAI).toLocalDate().toString();
        if (this == WEEK) return now.toLocalDate().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).toString();
        return now.toLocalDate().toString();
    }

    /** 首次失败后按 15、30、60、120 分钟退避，越过手机午夜或换刊时停止补查。 */
    long retryMillis(ZonedDateTime now, int attempt) {
        if (!requiresNetwork() || attempt < 1 || attempt > 10) return 0;
        Duration after = Duration.ofMinutes(15L << Math.min(attempt - 1, 3));
        ZonedDateTime later = now.plus(after);
        return later.toLocalDate().equals(now.toLocalDate()) && edition(later).equals(edition(now))
                ? after.toMillis() : 0;
    }

    static boolean validDate(String value) {
        if (value == null || !value.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")) return false;
        try { return LocalDate.parse(value).getYear() > 0; }
        catch (java.time.DateTimeException badDate) { return false; }
    }

    private static boolean validCode(String value) {
        return value != null && value.matches("[1-9][0-9]{0,9}") && Long.parseLong(value) <= Integer.MAX_VALUE;
    }

    /** 日期按 ISO 顺序比较，版本码按整数比较，避免将版本 10 当成比 9 更旧。 */
    boolean fresh(String key, String last) {
        if (this == UPDATE) return validCode(key) && (!validCode(last) || Long.parseLong(key) > Long.parseLong(last));
        return validDate(key) && (!validDate(last) || key.compareTo(last) > 0);
    }

    /** 每次变更设置递增代次。完成回调必须重新检查代次和开关，防止旧请求重新排队。 */
    boolean active(boolean isolated, boolean enabled, int ticketGeneration, int generation) {
        return enabled && canSchedule(isolated) && ticketGeneration == generation;
    }

    /**
     * 主界面也是启动器入口，不能仅凭动作名称跳转。先匹配本机签发的本次通知票据，
     * 再由栏目、权限范围和已存期号还原目标。参数不含外部 Intent 的网址。
     */
    static String tap(int id, String expected, String supplied, boolean isolated,
                      boolean enabled, String issue) {
        if (expected == null || expected.length() != 36 || !expected.equals(supplied)) return null;
        if (id == TEST_ID) return RiverSites.REMINDERS;
        ReminderKind kind = forId(id);
        if (kind == null || !enabled || !kind.canSchedule(isolated)) return null;
        return kind.page(issue);
    }

    // 只接受正式日期或合法版本号，绝不拼接外部地址。
    String page(String issue) {
        if (this == UPDATE) return validCode(issue) ? RiverSites.CHECK_UPDATE : null;
        if (!validDate(issue)) return null;
        switch (this) {
            case RADAR: return RiverSites.START + "radar/" + issue + ".html";
            case MIND: return RiverSites.HOME + "#daily-cognition";
            case LEARN: return RiverSites.HOME + "#daily-study";
            case WEEK: return RiverSites.START + "?full=1#learning-now";
            default: return null;
        }
    }
}
