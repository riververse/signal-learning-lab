package io.github.riververse.reader;

import android.app.job.*;
import android.content.*;
import android.net.Network;
import android.os.*;
import android.widget.Toast;
import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.*;
import javax.net.ssl.HttpsURLConnection;

/** 一类提醒同时只保留一个待执行任务。交替使用两个编号，避免在结束回调中覆盖正在运行的任务。 */
public final class ReminderJob extends JobService {
    private static final int FIRST = 12000;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Map<Integer, Future<?>> running = new HashMap<>();
    private final Map<Integer, JobParameters> tickets = new HashMap<>();
    private final ExecutorService pool = Executors.newFixedThreadPool(2);

    private static int first(ReminderKind k) { return FIRST + k.id * 2; }

    /** 修改开关、时刻或星期时先让回调失效，再撤销两个轮换编号的任务。保留去重记录。 */
    static void reset(Context c, ReminderKind k) {
        JobScheduler js = c.getSystemService(JobScheduler.class);
        SharedPreferences p = ReminderStore.prefs(c);
        p.edit().putInt(k.id+".gen",p.getInt(k.id+".gen",0)+1).apply();
        js.cancel(first(k));
        js.cancel(first(k)+1);
        if (k.canSchedule(ReaderBuild.ISOLATED) && ReminderStore.enabled(c,k)
                && !enqueue(c,k,first(k),0) && c instanceof android.app.Activity) {
            Toast.makeText(c,"系统暂时未能安排提醒。下次打开时会重试。",Toast.LENGTH_LONG).show();
        }
    }

    /** 重启或覆盖安装后保留有效的持久任务和退避进度，时区改变或任务异常时才重排。 */
    static void repair(Context c, boolean clockChanged) {
        // 新装且从未打开开关时没有作业待修复，避免开机和首次阅读时创建六个系统渠道。
        // 显式关闭也会保留 .on 键，仍须核对是否存在未被系统取消的作业。
        boolean configured = false;
        SharedPreferences saved = ReminderStore.prefs(c);
        for (ReminderKind k : ReminderKind.values()) {
            if (saved.contains(k.id+".on")) { configured = true; break; }
        }
        if (!configured) return;
        ReminderStore.channels(c);
        JobScheduler js = c.getSystemService(JobScheduler.class);
        for (ReminderKind k : ReminderKind.values()) {
            JobInfo left = js.getPendingJob(first(k)), right = js.getPendingJob(first(k)+1);
            JobInfo pending = left != null ? left : right;
            if (!k.canSchedule(ReaderBuild.ISOLATED) || !ReminderStore.enabled(c,k)) {
                if (pending != null) reset(c,k);
                continue;
            }
            if (clockChanged || pending == null || (left != null && right != null)
                    || pending.getExtras().getInt("generation",-1) != ReminderStore.prefs(c).getInt(k.id+".gen",0)
                    || !ZoneId.systemDefault().getId().equals(pending.getExtras().getString("zone"))) reset(c,k);
        }
    }

    public static final class Restore extends BroadcastReceiver {
        @Override public void onReceive(Context c,Intent intent) {
            String action = intent.getAction();
            repair(c,Intent.ACTION_TIME_CHANGED.equals(action) || Intent.ACTION_TIMEZONE_CHANGED.equals(action));
        }
    }

    private static boolean enqueue(Context c, ReminderKind k, int id, int attempt) {
        if (!k.canSchedule(ReaderBuild.ISOLATED) || !ReminderStore.enabled(c,k)) return false;
        ZonedDateTime now = ZonedDateTime.now();
        long wait = Duration.between(now, k.next(now, ReminderStore.minute(c,k), ReminderStore.weekday(c))).toMillis();
        // 发布时间晚于读者设定时刻时，只在当日补查。次日按原来的分钟执行。
        long retry = k.retryMillis(now,attempt);
        if (retry > 0 && retry < wait) wait = retry;
        else attempt = 0;
        PersistableBundle extras = new PersistableBundle();
        extras.putInt("attempt",attempt);
        extras.putString("zone",now.getZone().getId());
        extras.putLong("slot",now.toInstant().toEpochMilli()+wait);
        extras.putString("retryDay",attempt > 0 ? now.toLocalDate().toString() : "");
        extras.putString("retryEdition",attempt > 0 ? k.edition(now) : "");
        extras.putInt("generation",ReminderStore.prefs(c).getInt(k.id+".gen",0));
        JobInfo.Builder job = new JobInfo.Builder(id, new ComponentName(c,ReminderJob.class))
                .setPersisted(true).setExtras(extras).setMinimumLatency(Math.max(1,wait));
        if (k.requiresNetwork()) job.setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY);
        try {
            return c.getSystemService(JobScheduler.class).schedule(job.build()) == JobScheduler.RESULT_SUCCESS;
        } catch (IllegalStateException | SecurityException | IllegalArgumentException ex) { return false; }
    }

    private boolean active(JobParameters params, ReminderKind k) {
        return k.active(ReaderBuild.ISOLATED,ReminderStore.enabled(this,k),
                params.getExtras().getInt("generation",-1),ReminderStore.prefs(this).getInt(k.id+".gen",0));
    }

    @Override public boolean onStartJob(JobParameters p) {
        int id = p.getJobId();
        ReminderKind k = ReminderKind.forId((id-FIRST)/2);
        if (k == null || !active(p,k)) return false;
        ZonedDateTime now = ZonedDateTime.now();
        String edition = k.edition(now);
        String last = ReminderStore.prefs(this).getString(k.id+".last","");
        if (!ReminderStore.available(this,k) || !k.due(now, ReminderStore.minute(this,k), ReminderStore.weekday(this))
                || !now.getZone().getId().equals(p.getExtras().getString("zone"))
                || (k != ReminderKind.UPDATE && !k.fresh(edition,last))) {
            // 未到当天设定时刻的过期任务不补发昨天的通知。
            if (!enqueue(this,k,id^1,0)) {
                tickets.put(id,p);
                main.post(() -> {
                    if (tickets.get(id) != p) return;
                    tickets.remove(id);
                    jobFinished(p,active(p,k));
                });
                return true;
            }
            return false;
        }
        Network network = Build.VERSION.SDK_INT >= 28 ? p.getNetwork() : null;
        FutureTask<Void> task = new FutureTask<Void>(() -> {
            try {
                if (!active(p,k) || Thread.currentThread().isInterrupted()) throw new InterruptedException();
                if (k.requiresNetwork() && Build.VERSION.SDK_INT >= 28 && network == null)
                    throw new IOException("未分配可用网络");
                Notice n = load(k,edition,last,network);
                main.post(() -> complete(p,k,edition,n,false));
            } catch (Exception error) {
                if (!Thread.currentThread().isInterrupted()) main.post(() -> complete(p,k,edition,null,true));
            }
            return null;
        });
        tickets.put(id,p);
        running.put(id,task);
        pool.execute(task);
        return true;
    }

    private void complete(JobParameters p, ReminderKind k, String edition, Notice n, boolean failed) {
        int id = p.getJobId();
        if (tickets.get(id) != p) return;
        tickets.remove(id);
        running.remove(id);
        if (!active(p,k)) { jobFinished(p,false); return; }
        ZonedDateTime now = ZonedDateTime.now();
        boolean valid = edition.equals(k.edition(now)) && now.getZone().getId().equals(p.getExtras().getString("zone"))
                && k.due(now,ReminderStore.minute(this,k),ReminderStore.weekday(this));
        if (valid && n != null && k.fresh(n.key,ReminderStore.prefs(this).getString(k.id+".last",""))) {
            ReminderStore.send(this,k,n.key,n.title,n.body);
        }
        // 作业可能离线到次日才执行。当天重新起算补查次数，不能耗用前一期的重试预算。
        boolean sameDay = now.toLocalDate().toString().equals(p.getExtras().getString("retryDay"))
                && edition.equals(p.getExtras().getString("retryEdition"));
        int attempt = valid && failed ? (sameDay ? p.getExtras().getInt("attempt") : 0)+1 : 0;
        boolean scheduled = enqueue(this,k,id^1,attempt);
        jobFinished(p,!scheduled);
    }

    @Override public boolean onStopJob(JobParameters p) {
        JobParameters current = tickets.get(p.getJobId());
        // 系统停止回调可能重新封装参数，不能仅靠 Java 引用比较。
        if (current == null || current.getExtras().getInt("generation") != p.getExtras().getInt("generation")
                || current.getExtras().getLong("slot") != p.getExtras().getLong("slot"))
            return false;
        tickets.remove(p.getJobId());
        Future<?> f = running.remove(p.getJobId());
        if (f != null) f.cancel(true);
        ReminderKind k = ReminderKind.forId((p.getJobId()-FIRST)/2);
        return k != null && active(p,k);
    }

    @Override public void onDestroy() {
        for (Future<?> f : running.values()) f.cancel(true);
        tickets.clear();
        running.clear();
        pool.shutdownNow();
        super.onDestroy();
    }

    private static final class Notice {
        final String key,title,body;
        Notice(String key,String title,String body) { this.key=key;this.title=title;this.body=body; }
    }
    private Notice load(ReminderKind k, String day, String last, Network network) throws Exception {
        if (!k.canSchedule(ReaderBuild.ISOLATED)) return null;
        switch (k) {
            case LEARN: return new Notice(day,k.label,"继续今天的课文，按当前学习进度选读。");
            case MIND: return new Notice(day,k.label,"继续今天的判断练习，读完后试试三道迁移题。");
            case WEEK: return new Notice(day,k.label,"打开本周观察，查看行业前沿、学习选题和动手实验。");
            case RADAR:
                String html = download(k.page(day),network);
                int pairs = IssueCheck.pairs(html,day);
                if (pairs == 0) throw new IOException("今日刊尚未上线");
                return new Notice(day,"工程日报 · "+day.substring(5).replace('-', '/'),
                        "AI 编程工具 "+pairs+" 条，嵌入式工程 "+pairs+" 条。点此阅读当天简报。");
            case UPDATE:
                UpdatePolicy.Release release = UpdateCheck.availableVersion(this,network);
                if (release == null || !k.fresh(Long.toString(release.code),last)) return null;
                return new Notice(Long.toString(release.code),"江河奔涌 "+release.name+" 可更新","查看版本说明和安装包校验值。");
            default: return null;
        }
    }

    private static String download(String url, Network network) throws IOException {
        if (ReaderBuild.ISOLATED || !RiverSites.isInternal(url)) throw new IOException("不允许读取此地址");
        URL u = new URL(url);
        HttpsURLConnection c = (HttpsURLConnection)(network == null ? u.openConnection() : network.openConnection(u));
        c.setInstanceFollowRedirects(false);
        c.setUseCaches(false);
        c.setRequestProperty("Cache-Control","no-cache");
        c.setConnectTimeout(6000);
        c.setReadTimeout(6000);
        try {
            final int limit = 256*1024;
            String mime = c.getContentType();
            if (c.getResponseCode()!=200 || c.getContentLengthLong()>limit
                    || mime == null || !mime.split(";",2)[0].trim().equalsIgnoreCase("text/html"))
                throw new IOException("暂不可用");
            try (InputStream in=c.getInputStream(); ByteArrayOutputStream data=new ByteArrayOutputStream()) {
                byte[] block=new byte[4096]; int len;
                while ((len=in.read(block))!=-1) {
                    if (Thread.currentThread().isInterrupted() || data.size()+len>limit) throw new IOException();
                    data.write(block,0,len);
                }
                return data.toString(StandardCharsets.UTF_8.name());
            }
        } finally { c.disconnect(); }
    }
}
