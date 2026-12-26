package io.github.riververse.reader;

import android.content.Context;
import android.content.SharedPreferences;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import javax.net.ssl.HttpsURLConnection;

/**
 * 将启动页与公开读本放在原有 HTTPS 源下，避免启动时等待数十个网页请求。
 * 主文档和依赖共用同一份索引。网络只在独立线程核对变化，不改变当前页和学习记录。
 * 仅对固定站点的静态内容生效；登录、更新清单、站外内容、用户提交永远不在此处缓存。
 */
final class BundledPages {
    private static final String PATH = "/signal-learning-lab/start/";
    private static final String ORIGIN = "https://riververse.github.io";
    private static final String INDEX = "reader-assets.json";
    private static final long HOUR = 3_600_000L;
    private static final int MAX_INDEX = 64 * 1024, MAX_FILE = 2 * 1024 * 1024;
    private static final Pattern ROW = Pattern.compile(
            "\\[\"([a-z0-9][a-z0-9_-]{0,70}\\.(?:html|js|css|webp|jpg|svg))\",([1-9][0-9]{0,6}),\"([0-9a-f]{64})\"\\]");
    private static final ExecutorService WORK = Executors.newSingleThreadExecutor();
    private static final AtomicBoolean RUNNING = new AtomicBoolean();
    private final Context app;
    private Map<String, Entry> packaged;
    private File folder, pointer;
    private String stamp;
    private volatile Map<String,Entry> ready, active;
    private volatile boolean online;

    /** 构造只保留应用上下文，索引和磁盘访问都留给 WebView 工作线程。 */
    BundledPages(Context context) { app = context.getApplicationContext(); }

    /** 返回同源静态响应；非清单 GET 或手动直连模式交由 WebView 使用原网络行为。 */
    WebResourceResponse response(WebResourceRequest request) {
        if (!"GET".equals(request.getMethod()) ||
                !request.getUrl().toString().startsWith(ORIGIN + PATH)) return null;
        String path = request.getUrl().getEncodedPath();
        if (path == null || !path.startsWith(PATH)) return null;
        String name = path.substring(PATH.length());
        if (name.isEmpty()) name = "index.html";
        if (request.isForMainFrame()) online = "1".equals(request.getUrl().getQueryParameter("online"));
        if (online) return null;
        try {
            if (ready == null) initialize();
            if (request.isForMainFrame()) {
                active = ready;
                queue(false, null);
            }
            Entry entry = active.get(name);
            if (entry == null) return null;
            InputStream stream = entry.file == null ? app.getAssets().open(name)
                    : new FileInputStream(entry.file);
            String type = mime(name);
            return new WebResourceResponse(type, binary(name) ? null : "UTF-8", 200, "OK",
                    Collections.singletonMap("Cache-Control","no-store"), stream);
        } catch (IOException | RuntimeException ignored) {
            // 个别资源损坏时仍允许网络原址恢复，不能影响其他页面的导航。
            return null;
        }
    }

    /** 下拉刷新显式重新核对，省略自动检查的时间间隔。完成后在后台线程回调。 */
    void refresh(Runnable done) { queue(true,done); }
    void refresh() { refresh(null); }

    private synchronized void initialize() throws IOException {
        if (ready != null) return;
        byte[] bytes = read(app.getAssets().open(INDEX), MAX_INDEX);
        stamp = sha(bytes);
        folder = new File(app.getNoBackupFilesDir(),"river-pages");
        pointer = new File(folder,stamp+".json");
        packaged = parse(bytes);
        Map<String,Entry> selected = packaged;
        if (pointer.isFile()) {
            try {
                Map<String,Entry> previous = parse(read(new FileInputStream(pointer), MAX_INDEX));
                for (Entry e : previous.values()) {
                    if (e.file != null && !e.valid()) throw new IOException("课程缓存不完整");
                }
                selected = previous;
            } catch (IOException ignored) {
                // 上次快照缺文件，先用安装包保证本次可读，之后后台自动修复。
            }
        }
        active = selected;
        ready = selected;
    }

    private void queue(boolean manual,Runnable done) {
        if (!RUNNING.compareAndSet(false,true)) {
            if (done != null) WORK.execute(done);
            return;
        }
        WORK.execute(() -> {
            try {
                initialize();
                SharedPreferences prefs = app.getSharedPreferences("reader-check",Context.MODE_PRIVATE);
                long now = System.currentTimeMillis();
                long wait = prefs.getLong(stamp,0) - now;
                if (!manual && wait > 0 && wait <= 4*HOUR) return;
                prefs.edit().putLong(stamp,now+HOUR/6).apply();
                update();
                prefs.edit().putLong(stamp,now+4*HOUR).apply();
            } catch (IOException | RuntimeException ignored) {
                // 断网、部分资源未部署、内容校验失败时，已激活读本仍能完整打开。
            } finally {
                RUNNING.set(false);
                if (done != null) done.run();
            }
        });
    }

    /** 只拉取变更文件。更新中断后复用已校验的片段，全部就绪才原子替换清单。 */
    private void update() throws IOException {
        byte[] bytes = get(INDEX,MAX_INDEX);
        Map<String,Entry> next = parse(bytes);
        Files.createDirectories(folder.toPath());
        for (Map.Entry<String,Entry> item : next.entrySet()) {
            Entry e = item.getValue();
            if (e.file == null || e.valid()) continue;
            String name = item.getKey();
            byte[] downloaded = get(name+"?reader="+e.hash.substring(0,16),binary(name)?e.size:MAX_FILE*2);
            if (!binary(name)) downloaded = normalize(downloaded).getBytes(StandardCharsets.UTF_8);
            if (downloaded.length != e.size || !sha(downloaded).equals(e.hash)) {
                throw new IOException("站点资源正在同步");
            }
            replace(e.file,downloaded);
        }
        replace(pointer,bytes);
        ready = next;
        // 仅回收本模块命名的过期文件，正在显示的快照留到下一轮再释放。
        File[] files = folder.listFiles();
        if (files == null) return;
        java.util.Set<File> keep = new java.util.HashSet<>();
        for (Entry entry : active.values()) keep.add(entry.file);
        for (Entry entry : next.values()) keep.add(entry.file);
        for (File f : files) if (f.getName().matches("[a-f0-9]{64}\\.page") && !keep.contains(f))
            Files.deleteIfExists(f.toPath());
    }

    private static void replace(File file,byte[] bytes) throws IOException {
        File temp = new File(file.getParentFile(),"pending.tmp");
        Files.write(temp.toPath(),bytes);
        Files.move(temp.toPath(),file.toPath(),StandardCopyOption.ATOMIC_MOVE,StandardCopyOption.REPLACE_EXISTING);
    }

    /** 仅接受 bundle-index.cjs 的封闭明细格式，禁止远程清单引入外站、任意路径或数据文件。 */
    private Map<String,Entry> parse(byte[] bytes) throws IOException {
        String[] lines = normalize(bytes).split("\n");
        if (lines.length<3 || lines.length>302 || !lines[0].equals("{\"format\":1,\"files\":[")
                || !lines[lines.length-1].equals("]}")) throw new IOException("清单格式有误");
        Map<String,Entry> result = new HashMap<>();
        int total = 0;
        for (int i=1;i<lines.length-1;i++) {
            String line=lines[i];
            if (i<lines.length-2) {
                if (!line.endsWith(",")) throw new IOException("清单不完整");
                line=line.substring(0,line.length()-1);
            }
            Matcher row = ROW.matcher(line);
            if (!row.matches()) throw new IOException("不允许的资源");
            String name = row.group(1), hash = row.group(3);
            if (name.endsWith(".html") && !(name.equals("index.html") || name.equals("pocket.html")
                    || name.equals("check-update.html") || name.equals("signal-book.html")))
                throw new IOException("不允许的页面");
            int size=Integer.parseInt(row.group(2));
            total += size;
            if(size > MAX_FILE || total > 16*1024*1024 || result.containsKey(name))
                throw new IOException("资源超出限制");
            Entry original = packaged==null ? null : packaged.get(name);
            File file = packaged==null || (original != null && hash.equals(original.hash) && size==original.size)
                ? null : new File(folder,hash+".page");
            result.put(name,new Entry(file,hash,size));
        }
        for (String name : new String[]{"pocket.html","index.html","signal-book.html","check-update.html",
                "pocket.js","pocket.css","pocket-catalog.js","function-desk.js","function-desk.css"})
            if (!result.containsKey(name)) throw new IOException("缺少阅读入口");
        return Collections.unmodifiableMap(result);
    }

    private static class Entry {
        final File file;
        final String hash;
        final int size;
        Entry(File f,String h,int n){ file=f;hash=h;size=n; }
        boolean valid() throws IOException {
            return file.isFile() && file.length()==size && sha(read(new FileInputStream(file),size)).equals(hash);
        }
    }

    private static String normalize(byte[] bytes) {
        return new String(bytes,StandardCharsets.UTF_8).replace("\r\n","\n");
    }

    private static String sha(byte[] bytes) {
        try {
            byte[] value=MessageDigest.getInstance("SHA-256").digest(bytes);
            StringBuilder out=new StringBuilder(64);
            for (byte x:value) out.append(Integer.toHexString(256+(x&255)).substring(1));
            return out.toString();
        } catch (NoSuchAlgorithmException impossible) { throw new IllegalStateException(impossible); }
    }

    /** 不接受重定向，也不携带网页登录状态和浏览记录。 */
    private static byte[] get(String resource,int limit) throws IOException {
        HttpsURLConnection c=(HttpsURLConnection)new URL(ORIGIN+PATH+resource).openConnection();
        try {
            c.setInstanceFollowRedirects(false);c.setUseCaches(false);
            c.setConnectTimeout(4500);c.setReadTimeout(5500);
            c.setRequestProperty("Cache-Control","no-cache");
            if(c.getResponseCode()!=200)throw new IOException("站点未就绪");
            return read(c.getInputStream(),limit);
        } finally {c.disconnect();}
    }

    private static byte[] read(InputStream stream,int limit) throws IOException {
        try (InputStream in=stream; ByteArrayOutputStream bytes=new ByteArrayOutputStream()) {
            byte[] chunk=new byte[8192];
            for(int n;(n=in.read(chunk))!=-1;) {
                if(bytes.size()+n > limit)throw new IOException("响应过大");
                bytes.write(chunk,0,n);
            }
            return bytes.toByteArray();
        }
    }
    private static boolean binary(String name) { return name.endsWith(".webp") || name.endsWith(".jpg"); }
    private static String mime(String name) {
        if(name.endsWith(".html"))return "text/html";
        if(name.endsWith(".css"))return "text/css";
        if(name.endsWith(".js"))return "text/javascript";
        if(name.endsWith(".webp"))return "image/webp";
        if(name.endsWith(".jpg"))return "image/jpeg";
        return "image/svg+xml";
    }
}