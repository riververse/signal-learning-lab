package io.github.riververse.reader;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.Dialog;
import android.app.TimePickerDialog;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Switch;
import android.widget.TextView;

import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.Locale;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.WeakHashMap;

/** 原生设置不导航网页，关闭后保留原文的阅读位置和输入。所有方法都在主线程执行。 */
final class ReminderSettings {
    private final int paper, ink, accent, soft, muted, warning, dividerInk;
    private final int theme;
    private final boolean stacked;
    private static final DateTimeFormatter WHEN = DateTimeFormatter.ofPattern("M 月 d 日 HH:mm", Locale.CHINA);
    private static final int FULL = LinearLayout.LayoutParams.MATCH_PARENT;
    private static final int WRAP = LinearLayout.LayoutParams.WRAP_CONTENT;
    private static final String[] DAYS = {"周一", "周二", "周三", "周四", "周五", "周六", "周日"};
    private static final WeakHashMap<Activity, WeakReference<ReminderSettings>> PANELS =
            new WeakHashMap<>();

    private final Activity host;
    private final AlertDialog dialog;
    private final TextView status;
    private final Button permission, test;
    private final ArrayList<Row> rows = new ArrayList<>();
    private Dialog picker;

    private static ReminderSettings panel(Activity a) {
        WeakReference<ReminderSettings> ref = PANELS.get(a);
        return ref == null ? null : ref.get();
    }

    static void show(Activity a) {
        if (a.isFinishing() || a.isDestroyed() || panel(a) != null) return;
        ReminderSettings settings = new ReminderSettings(a);
        PANELS.put(a, new WeakReference<>(settings));
        settings.render();
        settings.dialog.show();
    }

    static void onResume(Activity a) {
        ReminderSettings settings = panel(a);
        if (settings != null) settings.render();
    }

    static void onDestroy(Activity a) {
        ReminderSettings settings = panel(a);
        PANELS.remove(a);
        if (settings != null) {
            settings.closePicker();
            settings.dialog.dismiss();
        }
    }

    private void closePicker() {
        if (picker != null) picker.dismiss();
        picker = null;
    }

    private ReminderSettings(Activity activity) {
        host = activity;
        boolean dark = activity instanceof MainActivity && ((MainActivity) activity).isReaderDark();
        theme = dark ? android.R.style.Theme_Material_Dialog_Alert : android.R.style.Theme_Material_Light_Dialog_Alert;
        paper = activity.getColor(dark ? R.color.night_paper : R.color.paper);
        accent = activity.getColor(dark ? R.color.night_accent : R.color.river_accent);
        ink = dark ? 0xfff2f5fd : 0xff14171e;
        muted = dark ? 0xffb9c4db : 0xff515d72;
        warning = dark ? 0xffffbd85 : 0xff92430d;
        soft = dark ? 0xff242d3e : 0xffedf3ff;
        dividerInk = dark ? 0xff303747 : 0xffe2e7ef;
        // 大字号和分屏下，星期与时间各占一行，不缩小系统字号。
        android.content.res.Configuration config = activity.getResources().getConfiguration();
        stacked = config.screenWidthDp < 360 || config.fontScale > 1.25f;
        ReminderStore.channels(host);
        ScrollView scroll = new ScrollView(host);
        scroll.setBackgroundColor(paper);
        LinearLayout page = new LinearLayout(host);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(dp(18), dp(20), dp(18), dp(16));
        scroll.addView(page, FULL, WRAP);
        TextView title = label("消息与提醒", 22, ink);
        title.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        page.addView(title);
        TextView intro = label("按手机当地时间提醒。修改后立即保存，下次设定时刻生效。省电模式可能推迟通知。", 15, muted);
        intro.setPadding(0, dp(6), 0, dp(8));
        page.addView(intro);
        status = label("", 15, accent);
        status.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        status.setPadding(0, 0, 0, dp(8));
        page.addView(status, FULL, WRAP);
        permission = action("", v -> ReminderStore.request(host));
        page.addView(permission, FULL, WRAP);
        for (ReminderKind kind : ReminderKind.values()) rows.add(new Row(page, kind));
        test = action("发送一条测试通知", v -> ReminderStore.test(host));
        test.setTextColor(paper);
        test.setBackground(fill(accent));
        LinearLayout.LayoutParams testLayout = new LinearLayout.LayoutParams(FULL, WRAP);
        testLayout.topMargin = dp(18);
        page.addView(test, testLayout);
        TextView tip = label("测试仅发送一条本机通知，不改变提醒计划。", 15, muted);
        tip.setPadding(0, dp(8), 0, dp(4));
        page.addView(tip);
        dialog = new AlertDialog.Builder(host, theme)
                .setView(scroll).setPositiveButton("完成", null).create();
        dialog.setOnShowListener(d -> {
            Button done = dialog.getButton(AlertDialog.BUTTON_POSITIVE);
            done.setTextColor(accent);
            done.setTextSize(16);
        });
        dialog.setOnDismissListener(d -> {
            closePicker();
            if (panel(host) == this) PANELS.remove(host);
        });
    }

    /** 页面、权限回调和设置页返回共用一个刷新入口。这里只读取状态，不申请权限。 */
    private void render() {
        boolean allowed = ReminderStore.allowed(host);
        boolean prompt = ReminderStore.firstRequest(host);
        int active = 0, blocked = 0;
        for (Row row : rows) {
            row.refresh(allowed);
            if (!row.toggle.isChecked() || !row.kind.canSchedule(ReaderBuild.ISOLATED)) continue;
            if (allowed && row.channel.getVisibility() == View.VISIBLE) blocked++;
            else if (allowed) active++;
        }
        permission.setText(prompt ? "允许通知" : "系统通知设置");
        test.setText(!allowed ? (prompt ? "先允许通知，再测试" : "前往系统开启通知")
                : ReminderStore.channelEnabled(host, null) ? "发送一条测试通知" : "去设置开启测试通知");
        status.setTextColor(allowed && blocked == 0 ? accent : warning);
        if (!allowed) {
            status.setText(prompt ? "首次开启提醒时会向你申请通知权限。" : "系统通知已关闭。偏好已保留，阅读不受影响。");
        } else if (blocked > 0) {
            status.setText("有 " + blocked + " 项被系统关闭，可在对应提醒下恢复。");
        } else {
            status.setText(active == 0 ? "暂未开启定时提醒。" : "已开启 " + active + " 项定时提醒。");
        }
    }

    private final class Row {
        final ReminderKind kind;
        final Switch toggle;
        final TextView next;
        final Button time, channel;
        Button weekday;

        Row(LinearLayout page, ReminderKind item) {
            kind = item;
            View line = new View(host);
            line.setBackgroundColor(dividerInk);
            LinearLayout.LayoutParams divider = new LinearLayout.LayoutParams(FULL, dp(1));
            divider.topMargin = dp(16);
            page.addView(line, divider);
            toggle = new Switch(host);
            toggle.setText(kind.label);
            toggle.setTextSize(17);
            toggle.setTextColor(ink);
            toggle.setTypeface(Typeface.DEFAULT_BOLD);
            toggle.setSwitchPadding(dp(8));
            toggle.setMinHeight(dp(56));
            toggle.setSingleLine(false);
            toggle.setShowText(false);
            int[][] states = {{android.R.attr.state_checked}, {}};
            toggle.setTrackTintList(new ColorStateList(states, new int[]{accent, 0xff8793a7}));
            toggle.setThumbTintList(ColorStateList.valueOf(paper));
            toggle.setOnCheckedChangeListener((button, checked) -> {
                if (checked == ReminderStore.enabled(host, kind)) return;
                ReminderStore.setEnabled(host, kind, checked);
                render();
                if (checked && kind.canSchedule(ReaderBuild.ISOLATED)
                        && ReminderStore.firstRequest(host)) ReminderStore.request(host);
            });
            page.addView(toggle, FULL, WRAP);
            String detail = kind.description;
            if (!kind.canSchedule(ReaderBuild.ISOLATED)) {
                detail = kind == ReminderKind.RADAR
                        ? "隔离版仅保存时间和开关，不联网查刊，也不发送到刊通知。"
                        : "隔离版仅保存设置，不联网查新版。可在「我的」手动体验本机版本检查。";
            }
            TextView description = label(detail, 15, muted);
            description.setPadding(0, 0, 0, dp(8));
            page.addView(description, FULL, WRAP);
            LinearLayout actions = new LinearLayout(host);
            actions.setOrientation(stacked ? LinearLayout.VERTICAL : LinearLayout.HORIZONTAL);
            if (kind == ReminderKind.WEEK) {
                weekday = action("", v -> pickDay());
                LinearLayout.LayoutParams left = stacked
                        ? new LinearLayout.LayoutParams(FULL, WRAP) : new LinearLayout.LayoutParams(0, WRAP, 1);
                if (stacked) left.bottomMargin = dp(8);
                else left.rightMargin = dp(8);
                actions.addView(weekday, left);
            }
            time = action("", v -> pickTime());
            actions.addView(time, stacked ? new LinearLayout.LayoutParams(FULL, WRAP)
                    : new LinearLayout.LayoutParams(0, WRAP, 1));
            page.addView(actions, FULL, WRAP);
            next = label("", 14, muted);
            next.setPadding(0, dp(7), 0, 0);
            next.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
            page.addView(next, FULL, WRAP);
            channel = action("", v -> {
                if (ReminderStore.allowed(host)) ReminderStore.openChannel(host, kind);
                else ReminderStore.request(host);
            });
            channel.setTextColor(warning);
            channel.setContentDescription("打开" + kind.label + "的系统通知设置");
            LinearLayout.LayoutParams warningLayout = new LinearLayout.LayoutParams(FULL, WRAP);
            warningLayout.topMargin = dp(6);
            warningLayout.bottomMargin = dp(4);
            page.addView(channel, warningLayout);
        }

        void refresh(boolean appAllowed) {
            toggle.setChecked(ReminderStore.enabled(host, kind));
            int minutes = ReminderStore.minute(host, kind);
            String clock = String.format(Locale.ROOT, "%02d:%02d", minutes / 60, minutes % 60);
            time.setText(weekday == null ? "提醒时间  " + clock : clock);
            time.setContentDescription("调整" + kind.label + "提醒时间，当前 " + clock);
            if (weekday != null) {
                String day = DAYS[ReminderStore.weekday(host) - 1];
                weekday.setText("每" + day);
                weekday.setContentDescription("调整周报提醒日，当前" + day);
            }
            boolean schedule = toggle.isChecked() && kind.canSchedule(ReaderBuild.ISOLATED);
            boolean permitted = appAllowed && ReminderStore.channelEnabled(host, kind);
            channel.setVisibility(schedule && !permitted ? View.VISIBLE : View.GONE);
            channel.setText(appAllowed ? "此类通知已关闭，去设置" : "系统通知未开启，去设置");
            next.setVisibility(schedule && permitted ? View.VISIBLE : View.GONE);
            if (schedule && permitted) {
                ZonedDateTime slot = kind.next(ZonedDateTime.now(), minutes, ReminderStore.weekday(host));
                // 当天已提醒过再改晚时间，仍会在下一时刻检查，但不会重复发同一期。
                String last = ReminderStore.prefs(host).getString(kind.id+".last", "");
                boolean duplicate = kind != ReminderKind.UPDATE && !kind.fresh(kind.edition(slot), last);
                next.setText(duplicate ? "本期已提醒，修改时间不会重复发送。" : "下次检查  " + WHEN.format(slot));
            }
        }

        void pickTime() {
            closePicker();
            int minutes = ReminderStore.minute(host, kind);
            picker = new TimePickerDialog(host, theme, (view, hour, minute) -> {
                ReminderStore.setMinute(host, kind, hour * 60 + minute);
                render();
            }, minutes / 60, minutes % 60, true);
            picker.show();
        }

        void pickDay() {
            closePicker();
            picker = new AlertDialog.Builder(host, theme).setTitle("周报提醒日")
                    .setSingleChoiceItems(DAYS, ReminderStore.weekday(host) - 1, (d, index) -> {
                        ReminderStore.setWeekday(host, index + 1);
                        d.dismiss();
                        render();
                    }).setNegativeButton("取消", null).show();
        }
    }

    private int dp(int value) {
        return Math.round(value * host.getResources().getDisplayMetrics().density);
    }

    private TextView label(String value, int sp, int color) {
        TextView text = new TextView(host);
        text.setText(value);
        text.setTextSize(sp);
        text.setTextColor(color);
        text.setLineSpacing(dp(3), 1.12f);
        return text;
    }

    private RippleDrawable fill(int color) {
        GradientDrawable background = new GradientDrawable();
        background.setColor(color);
        background.setCornerRadius(dp(15));
        return new RippleDrawable(ColorStateList.valueOf(0x301464ef), background, null);
    }

    private Button action(String value, View.OnClickListener click) {
        Button button = new Button(host, null, android.R.attr.borderlessButtonStyle);
        button.setText(value);
        button.setAllCaps(false);
        button.setSingleLine(false);
        button.setTextSize(16);
        button.setTextColor(accent);
        button.setGravity(Gravity.CENTER);
        button.setMinWidth(0);
        button.setMinHeight(dp(48));
        button.setPadding(dp(6), dp(6), dp(6), dp(6));
        button.setLetterSpacing(0);
        button.setBackground(fill(soft));
        button.setOnClickListener(click);
        return button;
    }
}
