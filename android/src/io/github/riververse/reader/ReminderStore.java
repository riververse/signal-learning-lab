package io.github.riververse.reader;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.widget.Toast;
import java.util.UUID;

/** 这些设置独立于网页存储和同步队列。仅在应用主线程写入。 */
final class ReminderStore {
    static final String TEST = "river.notify.test";
    static final String ACTION = "io.github.riververse.reader.REMINDER";
    static final int PERMISSION = 120;
    private ReminderStore() {}

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("river.notifications.v1", Context.MODE_PRIVATE);
    }

    static void channels(Context c) {
        NotificationManager m = c.getSystemService(NotificationManager.class);
        if (m == null) return;
        for (ReminderKind k : ReminderKind.values()) {
            if (m.getNotificationChannel(k.channel) == null)
                m.createNotificationChannel(new NotificationChannel(k.channel, k.label, NotificationManager.IMPORTANCE_DEFAULT));
        }
        if (m.getNotificationChannel(TEST) == null)
            m.createNotificationChannel(new NotificationChannel(TEST, "提醒测试", NotificationManager.IMPORTANCE_DEFAULT));
    }

    static boolean enabled(Context c, ReminderKind k) { return prefs(c).getBoolean(k.id+".on", false); }
    static int minute(Context c, ReminderKind k) {
        int value = prefs(c).getInt(k.id+".minute", k.defaultMinute);
        return value >= 0 && value < 1440 ? value : k.defaultMinute;
    }

    static int weekday(Context c) {
        int value = prefs(c).getInt("weekday", 7);
        return value >= 1 && value <= 7 ? value : 7;
    }

    static void setEnabled(Context c, ReminderKind k, boolean on) {
        if (enabled(c,k) == on) return;
        // 关闭只撤销当前通知与点击凭据，保留已发期号，防止当天重新开启后重复发送。
        SharedPreferences.Editor edit = prefs(c).edit().putBoolean(k.id+".on", on);
        if (!on) {
            edit.remove(k.id+".ticket");
            NotificationManager manager = c.getSystemService(NotificationManager.class);
            if (manager != null) manager.cancel(k.id);
        }
        edit.apply();
        ReminderJob.reset(c, k);
    }
    static void setMinute(Context c, ReminderKind k, int minute) {
        if (minute < 0 || minute > 1439 || minute == minute(c,k)) return;
        prefs(c).edit().putInt(k.id+".minute", minute).apply();
        ReminderJob.reset(c, k);
    }
    static void setWeekday(Context c, int day) {
        if (day < 1 || day > 7 || day == weekday(c)) return;
        prefs(c).edit().putInt("weekday", day).apply();
        ReminderJob.reset(c, ReminderKind.WEEK);
    }

    /** 应用总权限和各渠道独立。用户从系统设置返回后读实时状态，不缓存授权结果。 */
    static boolean allowed(Context c) {
        NotificationManager m = c.getSystemService(NotificationManager.class);
        return m != null && m.areNotificationsEnabled() &&
                (Build.VERSION.SDK_INT < 33 || c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                        == PackageManager.PERMISSION_GRANTED);
    }

    static boolean channelEnabled(Context c, ReminderKind k) {
        NotificationManager m = c.getSystemService(NotificationManager.class);
        if (m == null) return false;
        NotificationChannel channel = m.getNotificationChannel(k == null ? TEST : k.channel);
        return channel != null && channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    static boolean available(Context c, ReminderKind k) {
        return allowed(c) && channelEnabled(c, k);
    }

    /** 限首次主动开启时弹一次。拒绝、划走、切换其他开关或返回前台都不会自动再次申请。 */
    static boolean firstRequest(Activity a) {
        return Build.VERSION.SDK_INT >= 33 && !prefs(a).getBoolean("asked", false)
                && a.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED;
    }

    static void request(Activity a) {
        if (firstRequest(a)) {
            prefs(a).edit().putBoolean("asked", true).apply();
            a.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, PERMISSION);
        } else {
            openChannel(a, null);
        }
    }

    static void openChannel(Activity a, ReminderKind k) {
        openSettings(a, k == null ? null : k.channel);
    }

    /** 测试渠道独立管理，不改变五种提醒的设置。系统缺少分类页时退回应用详情。 */
    private static void openSettings(Activity a, String channelId) {
        Intent i = new Intent(channelId == null ? Settings.ACTION_APP_NOTIFICATION_SETTINGS :
                Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,a.getPackageName());
        if (channelId != null) i.putExtra(Settings.EXTRA_CHANNEL_ID, channelId);
        try { a.startActivity(i); }
        catch (ActivityNotFoundException | SecurityException blocked) {
            try { a.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:"+a.getPackageName()))); }
            catch (ActivityNotFoundException | SecurityException e) {
                Toast.makeText(a,"请在系统设置中开启江河奔涌的通知。",Toast.LENGTH_LONG).show();
            }
        }
    }

    static void test(Activity a) {
        if (!allowed(a)) { request(a); return; }
        if (!channelEnabled(a, null)) { openSettings(a, TEST); return; }
        boolean sent = send(a, null, "", "江河奔涌 · 提醒测试", "这是一条本机测试通知。点此返回消息与提醒。");
        Toast.makeText(a, sent ? "已发送测试通知" : "通知未发送，请检查系统权限和测试渠道。", Toast.LENGTH_SHORT).show();
    }

    /** 只接受本机任务生成的固定文案。发送前复核资格，成功后同时保存期号与本次点击凭据。 */
    static boolean send(Context c, ReminderKind k, String issue, String title, String text) {
        if (k != null && (!k.canSchedule(ReaderBuild.ISOLATED) || !enabled(c, k)
                || !k.fresh(issue, prefs(c).getString(k.id+".last", "")))) return false;
        if (!available(c,k)) return false;
        int id = k == null ? ReminderKind.TEST_ID : k.id;
        String ticket = UUID.randomUUID().toString();
        Intent open = new Intent(c,MainActivity.class).setAction(ACTION)
                .putExtra("kind", id).putExtra("ticket",ticket)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap = PendingIntent.getActivity(c,id,open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification notice = new Notification.Builder(c,k == null ? TEST : k.channel)
                .setSmallIcon(R.drawable.ic_river_notice).setColor(0xff1464ef)
                .setContentTitle(title).setContentText(text).setStyle(new Notification.BigTextStyle().bigText(text))
                .setCategory(Notification.CATEGORY_REMINDER).setVisibility(Notification.VISIBILITY_PRIVATE)
                .setContentIntent(tap).setAutoCancel(true).build();
        try { c.getSystemService(NotificationManager.class).notify(id,notice); }
        catch (SecurityException revoked) { return false; }
        SharedPreferences.Editor edit = prefs(c).edit().putString(id+".ticket",ticket);
        if (k != null) edit.putString(k.id+".last",issue);
        edit.apply();
        return true;
    }

    /** 主 Activity 还接受启动器 Intent。只消费由本机签发的最近一张对应通知。 */
    static String consume(Context c, Intent i) {
        if (i == null || !ACTION.equals(i.getAction())) return null;
        final int id;
        final String candidate;
        try {
            id = i.getIntExtra("kind",-1);
            candidate = i.getStringExtra("ticket");
        } catch (android.os.BadParcelableException | ClassCastException malformed) { return null; }
        ReminderKind k = ReminderKind.forId(id);
        if (k == null && id != ReminderKind.TEST_ID) return null;
        SharedPreferences p = prefs(c);
        String target = ReminderKind.tap(id, p.getString(id+".ticket", null), candidate,
                ReaderBuild.ISOLATED, k != null && enabled(c,k), p.getString(id+".last", ""));
        if (target != null) p.edit().remove(id+".ticket").apply();
        return target;
    }
}
