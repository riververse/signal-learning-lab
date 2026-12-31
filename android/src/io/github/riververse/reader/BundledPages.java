package io.github.riververse.reader;

import android.content.Context;
import android.content.SharedPreferences;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayInputStream;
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
import java.util.function.Consumer;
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
    // 与 bundle-index.cjs 的入口约定相同。版本参数可变，样式文件名和加载方式须保持兼容。
    private static final Pattern EDITION_LINK = Pattern.compile(
            "<link\\s+rel=[\"']stylesheet[\"']\\s+href=[\"'](?:\\./)?pocket-edition\\.css(?:\\?[^\"'<>]*)?[\"'][^>]*>",
            Pattern.CASE_INSENSITIVE);
    private static final Pattern TODAY_NAV = Pattern.compile("<nav\\s+data-today-shortcuts(?=[\\s=>])[^<>]*>");
    private static final Pattern TODAY_STYLE = Pattern.compile("\\[data-today-shortcuts\\][^{};]*\\{");
    // 1.2.1 已有快捷导航，仍须区分可按需展开实验的版本，不能仅凭文件名或导航标记放行。
    private static final Pattern TODAY_LAB = Pattern.compile("<details\\s+data-today-lab(?=[\\s=>])[^<>]*>");
    private static final Pattern TODAY_LAB_STYLE = Pattern.compile("\\[data-today-lab\\][^{};]*\\{\\s*[-\\w]+\\s*:");
    private static final Pattern TODAY_GUIDE = Pattern.compile("<section\\s+data-today-guide(?=[\\s=>])[^<>]*>");
    private static final Pattern TODAY_GUIDE_STYLE = Pattern.compile("\\[data-today-guide\\][^{};]*\\{\\s*[-\\w]+\\s*:");
    private static final long HOUR = 3_600_000L;
    private static final int MAX_INDEX = 64 * 1024, MAX_FILE = 2 * 1024 * 1024;
    private static final Pattern ROW = Pattern.compile(
            "\\[\"([a-z0-9][a-z0-9_-]{0,70}\\.(?:html|js|css|webp|jpg|svg))\",([1-9][0-9]{0,6}),\"([0-9a-f]{64})\"\\]");
    private static final ExecutorService WORK = Executors.newSingleThreadExecutor();
    private static final AtomicBoolean RUNNING = new AtomicBoolean();
    private static final Map<String,String> LOCAL_HEADERS = headers(null);
    private static final Map<String,String> POCKET_HEADERS = headers("pocket.html");
    private static final Map<String,String> COGNITION_HEADERS = headers("cognition.html");
    private static final Map<String,String> RADAR_HEADERS = headers("radar-index.html");

    /**
     * WebResourceResponse 不能返回 3xx。目标只允许传入代码内的固定地址，查询和书签在页面中保留。
     * 使用 replace 避免把中间页塞进历史记录，系统返回一次就能回到原来阅读的位置。
     */
    private static WebResourceResponse legacyPage(String target) {
        byte[] page = ("<!doctype html><meta charset=utf-8><meta name=referrer content=no-referrer>"
                + "<title>江河奔涌</title><script>location.replace('" + target + "'+location.search+location.hash)</script>"
                + "<a href=\"" + target + "\">打开读本</a>").getBytes(StandardCharsets.UTF_8);
        return new WebResourceResponse("text/html", "UTF-8", 200, "OK",
                LOCAL_HEADERS, new ByteArrayInputStream(page));
    }

    /** 两个可触发认知同步的页面额外限制到逐项业务路径。此响应头与页面内的策略同时生效。 */
    private static Map<String,String> headers(String document) {
        Map<String,String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-store");
        String endpoint = document != null ? ReaderPolicy.connectSources(document)
                : ReaderBuild.ORIGIN.isEmpty() ? "'none'" : ReaderBuild.ORIGIN;
        if (ReaderBuild.ISOLATED) {
            // 连同 WebSocket、表单和 Worker 也限制在测试范围；公开站点域名仅用作 WebView 存储来源。
            headers.put("Content-Security-Policy", "default-src 'self'; img-src 'self' data: blob:; "
                    + "style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src "
                    + endpoint + "; worker-src 'none'; frame-src 'none'; object-src 'none'; "
                    + "base-uri 'self'; form-action 'none'");
        } else if (document != null) {
            headers.put("Content-Security-Policy", "connect-src " + endpoint
                    + "; worker-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
        }
        if (ReaderBuild.ISOLATED || document != null) {
            headers.put("X-DNS-Prefetch-Control", "off");
            headers.put("Referrer-Policy", "no-referrer");
        }
        return Collections.unmodifiableMap(headers);
    }
    private final Context app;
    private Map<String, Entry> packaged;
    private File folder, pointer;
    private String stamp;
    private volatile Map<String,Entry> ready, active;
    private volatile boolean online, damaged;

    /** 结果对应当前可见的快照，不因两个请求共用下载线程就把“失败”显示为“已是最新”。 */
    enum Result {
        CURRENT("课件已是最新。"),
        READY("更新就绪，下次打开读本生效。"),
        UNAVAILABLE("当前离线或校验失败，继续使用原课件。"),
        ISOLATED("隔离测试包只使用内置课件，不访问正式更新。");
        final String message;
        Result(String message) { this.message = message; }
    }

    /** 构造只保留应用上下文，索引和磁盘访问都留给 WebView 工作线程。 */
    BundledPages(Context context) { app = context.getApplicationContext(); }

    /** 封面第一次布局后与 WebView 初始化并行，只读本地索引，不在 UI 线程校验课件或启动联网。 */
    void prepareLocal() {
        WORK.execute(() -> {
            try { initialize(); }
            catch (IOException | RuntimeException unreadable) { damaged = true; }
        });
    }

    /** 首次可见之后才允许自动核对；测试包永远只读安装快照。 */
    void checkAfterPaint() { queue(false, null); }

    /** 返回同源静态响应；非清单 GET 或手动直连模式交由 WebView 使用原网络行为。 */
    WebResourceResponse response(WebResourceRequest request) {
        if (!"GET".equals(request.getMethod()) ||
                !request.getUrl().toString().startsWith(ORIGIN + PATH)) return null;
        String path = request.getUrl().getEncodedPath();
        if (path == null || !path.startsWith(PATH)) return null;
        String name = path.substring(PATH.length());
        if (name.isEmpty()) name = "index.html";
        if (request.isForMainFrame()) {
            // 旧站可能尚未发布新版认知课，避免直连旧版后跳过本地迁移与权限检查。
            online = !ReaderBuild.ISOLATED && !"cognition.html".equals(name)
                    && "1".equals(request.getUrl().getQueryParameter("online"));
            damaged = false;
            if (RiverSites.oldCognitionEntry(name)) return legacyPage(RiverSites.COGNITION);
            String radar = RiverSites.radarMirror(name, ReaderBuild.ISOLATED);
            if (radar != null) return legacyPage(RiverSites.START + radar);
        }
        if (online) return null;
        try {
            if (ready == null) initialize();
            if (request.isForMainFrame()) {
                active = ready;
            }
            Entry entry = active.get(name);
            if (entry == null) return null;
            InputStream stream = entry.file == null ? app.getAssets().open(name)
                    : new FileInputStream(entry.file);
            String type = mime(name);
            Map<String,String> policy = "cognition.html".equals(name) ? COGNITION_HEADERS
                    : "pocket.html".equals(name) ? POCKET_HEADERS
                    : RiverSites.RADAR_DOCUMENTS.contains(name) ? RADAR_HEADERS : LOCAL_HEADERS;
            return new WebResourceResponse(type, binary(name) ? null : "UTF-8", 200, "OK", policy, stream);
        } catch (IOException | RuntimeException ignored) {
            // 个别资源损坏时仍允许网络原址恢复，不能影响其他页面的导航。
            damaged = true;
            return null;
        }
    }

    /** 下拉只检查更新，完成后回调这次校验结果。测试包仅返回隔离说明。 */
    void refresh(Consumer<Result> done) { queue(true,done); }
    boolean localFailure() { return damaged; }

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
                verifyReaderEntry(previous);
                selected = previous;
            } catch (IOException ignored) {
                // 缺文件或旧页面不兼容时，整批回到包内读本。不要清理网页存储中的进度与配对。
            }
        }
        active = selected;
        ready = selected;
    }

    private void queue(boolean manual, Consumer<Result> done) {
        if (ReaderBuild.ISOLATED) {
            if (done != null) done.accept(Result.ISOLATED);
            return;
        }
        // 手动核对显式排在自动任务之后，避免把另一个 Activity 的检查状态当作本页结果。
        if (!manual && !RUNNING.compareAndSet(false,true)) return;
        WORK.execute(() -> {
            Result result = Result.UNAVAILABLE;
            try {
                initialize();
                SharedPreferences prefs = app.getSharedPreferences("reader-check",Context.MODE_PRIVATE);
                long now = System.currentTimeMillis();
                long wait = prefs.getLong(stamp,0) - now;
                if (!manual && wait > 0 && wait <= 4*HOUR) return;
                prefs.edit().putLong(stamp,now+HOUR/6).apply();
                update();
                result = sameSnapshot(ready, active) ? Result.CURRENT : Result.READY;
                prefs.edit().putLong(stamp,now+4*HOUR).apply();
            } catch (IOException | RuntimeException ignored) {
                // 断网、部分资源未部署、内容校验失败时，已激活读本仍能完整打开。
            } finally {
                if (!manual) RUNNING.set(false);
                if (done != null) done.accept(result);
            }
        });
    }

    /** 比对每一项名称、长度和内容摘要，即使后台刚刚完成下载也能提示“下次打开生效”。 */
    private static boolean sameSnapshot(Map<String, Entry> left, Map<String, Entry> right) {
        if (left.size() != right.size()) return false;
        for (Map.Entry<String,Entry> item : left.entrySet()) {
            Entry a = item.getValue(), b = right.get(item.getKey());
            if (b == null || a.size != b.size || !a.hash.equals(b.hash)) return false;
        }
        return true;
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
        verifyReaderEntry(next);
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

    /**
     * 冷启动恢复与更新提交共用同一兼容检查。旧版也有同名 CSS 和 JS，即使各自摘要正确，
     * 分批发布仍可能退回旧首页或缺少导航样式。分别跳过打包时已核对的文件，不能因 HTML
     * 沿用内置版而跳过脚本、目录或样式。拒绝时沿用已有整套快照，不触碰学习进度。
     */
    private static void verifyReaderEntry(Map<String,Entry> snapshot) throws IOException {
        Entry page = snapshot.get("pocket.html");
        if (page.file != null) {
            String html = normalize(read(new FileInputStream(page.file),page.size)).replaceAll("(?s)<!--.*?-->","");
            if (!EDITION_LINK.matcher(html).find()) throw new IOException("读本入口与内置页面不兼容");
        }
        Entry today = snapshot.get("pocket-today.js");
        if (today.file != null) {
            String js = normalize(read(new FileInputStream(today.file),today.size))
                    .replaceAll("(?s)/\\*.*?\\*/|<!--.*?-->|//[^\\r\\n]*","");
            if (!TODAY_NAV.matcher(js).find()) throw new IOException("今日页缺少快捷入口");
            if (!TODAY_LAB.matcher(js).find()) throw new IOException("今日页缺少可展开实验");
            if (!TODAY_GUIDE.matcher(js).find()) throw new IOException("今日页缺少本课导读");
        }
        // 课表也可能单独被旧版本替换。只对下载的副本检查，包内课表由构建脚本逐课核对。
        Entry catalog = snapshot.get("pocket-catalog.js");
        if (catalog.file != null && !normalize(read(new FileInputStream(catalog.file),catalog.size)).contains("\"guide\":[")) {
            throw new IOException("课表缺少今日图解");
        }
        Entry edition = snapshot.get("pocket-edition.css");
        if (edition.file != null) {
            String css = normalize(read(new FileInputStream(edition.file),edition.size)).replaceAll("(?s)/\\*.*?\\*/","");
            if (!TODAY_STYLE.matcher(css).find()) throw new IOException("今日页缺少快捷入口样式");
            if (!TODAY_LAB_STYLE.matcher(css).find()) throw new IOException("今日页缺少可展开实验样式");
            if (!TODAY_GUIDE_STYLE.matcher(css).find()) throw new IOException("今日页缺少本课导读样式");
        }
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
                    || name.equals("check-update.html") || name.equals("signal-book.html")
                    || name.equals("cognition.html") || RiverSites.RADAR_DOCUMENTS.contains(name)))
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
                "cognition.html","cognition-reader.js","cognition-reader.css","cognition-lessons.js",
                "cognition-figures.js","cognition-sync.js","pocket-cognition.js","pocket-cognition.css",
                "pocket.js","pocket.css","pocket-today.js","pocket-edition.css","pocket-catalog.js","function-desk.js","function-desk.css",
                "progress-config.js","progress-facts.js","progress-queue.js","progress-panel.js"})
            if (!result.containsKey(name)) throw new IOException("缺少阅读入口");
        if (!result.keySet().containsAll(RiverSites.RADAR_DOCUMENTS) || !result.containsKey("radar-reader.css"))
            throw new IOException("缺少工程日报离线资源");
        if (packaged != null) {
            // 防止部分部署把新包回退为缺少续学模块的旧站点。中转配置改变时须审核后同步更新 APK。
            for (String name : new String[]{"resume.js","resume-schema.js","resume-facts.js","dual-sync.js",
                    "dual-panel.js","river-labs.js","pocket-day.js","pocket-reader.js","river-quiz.js",
                    "reader-core.js","reader-map.js","reader-terms.js","pocket-search.js"}) {
                if (packaged.containsKey(name) && !result.containsKey(name))
                    throw new IOException("课件依赖不完整");
            }
            // 按周拆包后，降级或分批发布的清单绝不能悄悄裁掉本机已有的离线正文。
            for (int week=1;week<=12;week++) {
                String chapter = "reader-w" + (week<10?"0":"") + week + ".js";
                if (packaged.containsKey(chapter) && !result.containsKey(chapter))
                    throw new IOException("缺少已安装的周课件");
            }
            if (result.get("progress-config.js").file != null) throw new IOException("中转配置需要重新核对");
        }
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
