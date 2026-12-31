package io.github.riververse.reader;

import android.content.Context;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.net.URLStreamHandler;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.MessageDigest;
import java.security.cert.Certificate;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.net.ssl.HttpsURLConnection;

import static io.github.riververse.reader.ReaderPolicyTest.require;

/**
 * JDK 21 本机测试，读取本次生成的真实课件索引，使用测试目录和内存流模拟内容更新。
 * JVM 中所有 URL 请求只能由下方内存处理器应答，禁止建立实际连接。
 */
final class BundledPagesTest {
    private static volatile byte[] index, content, html, today, edition, catalog;
    private static int requests, entries;
    private static final byte[] NEW_PAGE="/* fixture: new page */".getBytes(StandardCharsets.UTF_8);

    private static final class MemoryResponse extends HttpsURLConnection {
        MemoryResponse(URL url) { super(url); }
        public String getCipherSuite() { return ""; }
        public Certificate[] getLocalCertificates() { return null; }
        public Certificate[] getServerCertificates() { return null; }
        public void connect() {}
        public boolean usingProxy() { return false; }
        public void disconnect() {}
        public int getResponseCode() throws IOException {
            requests++;
            if (index == null) throw new IOException("offline");
            return 200;
        }
        public InputStream getInputStream() throws IOException {
            String name = getURL().getPath();
            if (name.endsWith("/reader-assets.json")) return new ByteArrayInputStream(index);
            if (catalog!=null && name.endsWith("/pocket-catalog.js")) return new ByteArrayInputStream(catalog);
            if (name.endsWith("/pocket.js")) return new ByteArrayInputStream(content);
            if (name.endsWith("/pocket.html") && html!=null) return new ByteArrayInputStream(html);
            if (name.endsWith("/pocket-today.js") && today!=null) return new ByteArrayInputStream(today);
            if (name.endsWith("/pocket-edition.css") && edition!=null) return new ByteArrayInputStream(edition);
            throw new IOException("unknown file");
        }
    }

    private static byte[] read(BundledPages pages, String name, boolean main) throws IOException {
        WebResourceResponse response = pages.response(new WebResourceRequest(name,main));
        require(response != null, "unavailable "+name);
        if (ReaderBuild.ISOLATED) {
            String policy=response.headers.get("Content-Security-Policy");
            if ("cognition.html".equals(name) || "pocket.html".equals(name)) {
                require(policy.contains("connect-src "+ReaderPolicy.connectSources(name)+";"),"course CSP");
                require(!policy.contains("connect-src "+ReaderBuild.ORIGIN+";"),"no broad relay");
                require(!policy.contains("/v2/cognition/feedback"),"no teacher endpoint");
                require(policy.contains(ReaderBuild.ORIGIN+"/v2/cognition/submissions"),"course submit");
            } else if (RiverSites.RADAR_DOCUMENTS.contains(name)) {
                require(policy.contains("connect-src 'none';"),"offline daily issue");
            } else require(policy.contains("connect-src "+ReaderBuild.ORIGIN+";"), "isolated connect");
            require(policy.contains("worker-src 'none'"), "workers");
        }
        try (InputStream in = response.stream) { return in.readAllBytes(); }
    }

    private static String digest(byte[] bytes) throws Exception {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
    }

    private static void checkResult(BundledPages pages, BundledPages.Result expected) throws Exception {
        CompletableFuture<BundledPages.Result> completion = new CompletableFuture<>();
        pages.refresh(completion::complete);
        require(completion.get(10,TimeUnit.SECONDS) == expected,"unexpected result, expected "+expected);
    }

    /** 构造摘要和长度都正确、唯独内容版本不同的课件，排除因摘要不符提前失败的假阳性。 */
    private static byte[] withAsset(byte[] manifest, String name, byte[] data) throws Exception {
        String row = "[\""+name+"\","+data.length+",\""+digest(data)+"\"]";
        String updated = new String(manifest,StandardCharsets.UTF_8).replaceFirst(
                "\\[\""+Pattern.quote(name)+"\",\\d+,\"[0-9a-f]+\"\\]",row);
        require(updated.contains(row),"missing fixture row "+name);
        return updated.getBytes(StandardCharsets.UTF_8);
    }

    /** 各自移除一项功能。只让一份资源发生变化，确认检查不会因另一份仍是包内原件而漏过旧版本。 */
    private static void checkMixedHome(Context app, File work, String original, BundledPages pages,
            byte[] first, String tag, String marker)
            throws Exception {
        byte[] currentIndex = index;
        File pointer = new File(work,"river-pages/"+digest(original.getBytes(StandardCharsets.UTF_8))+".json");
        String scriptName="pocket-today.js", styleName="pocket-edition.css";
        byte[] currentScript=read(pages,scriptName,false), currentStyle=read(pages,styleName,false);
        String script=new String(currentScript,StandardCharsets.UTF_8);
        String style=new String(currentStyle,StandardCharsets.UTF_8);
        String start="<"+tag+" "+marker, selector="["+marker+"]";
        require(script.contains(start) && style.contains(selector),"bundled markup and style "+marker);
        // 保留注释、查询选择器和相似名称。移除实验时保留完整快捷导航，模拟 1.2.1 课件。
        today=(script.replace(marker,marker+"-old")
                +"\n// "+start+">\n/* "+start+"> */\n"
                +"document.querySelector('"+selector+"');").getBytes(StandardCharsets.UTF_8);
        edition=(style.replace(selector,"["+marker+"-old]")
                +"\n/* "+selector+" { display: grid; } */").getBytes(StandardCharsets.UTF_8);
        for (String name : new String[]{scriptName,styleName}) {
            index=withAsset(currentIndex,name,name.equals(scriptName)?today:edition);
            int previous=requests;
            checkResult(pages,BundledPages.Result.UNAVAILABLE);
            require(requests==previous+2,"must inspect downloaded "+name);
            require(Arrays.equals(Files.readAllBytes(pointer.toPath()),currentIndex),"bad pointer "+name);
            read(pages,"pocket.html",true);
            require(Arrays.equals(read(pages,"pocket.js",false),NEW_PAGE),"lost valid snapshot "+name);
            require(Arrays.equals(read(pages,scriptName,false),currentScript),"changed active navigation");
            require(Arrays.equals(read(pages,styleName,false),currentStyle),"changed active style");
            // 模拟旧缓存曾被写入。冷启动应整批退回包内，不能留下缓存里的其他新版文件。
            Files.write(pointer.toPath(),index);
            BundledPages cold = new BundledPages(app);
            read(cold,"pocket.html",true);
            require(Arrays.equals(read(cold,"pocket.js",false),first),"mixed restart "+name);
            require(Arrays.equals(read(cold,scriptName,false),currentScript),"lost bundled navigation");
            require(Arrays.equals(read(cold,styleName,false),currentStyle),"lost bundled style");
            Files.write(pointer.toPath(),currentIndex);
        }
        index=currentIndex;
        today=null;
        edition=null;
    }

    /** 兼容性双向对照。新脚本配旧样式与旧脚本配新样式均须拒绝，正常更新仍能应用。 */
    private static void checkShortcuts(Context app, File work, String original, BundledPages pages, byte[] first)
            throws Exception {
        checkMixedHome(app,work,original,pages,first,"nav","data-today-shortcuts");
        checkMixedHome(app,work,original,pages,first,"details","data-today-lab");
        checkMixedHome(app,work,original,pages,first,"section","data-today-guide");
        byte[] currentIndex=index;
        // 仅课表过期也应保留当前版本，不能用缺少图解的旧副本覆盖随包课表。
        byte[] currentCatalog=read(pages,"pocket-catalog.js",false);
        catalog=new String(currentCatalog,StandardCharsets.UTF_8).replace("\"guide\":[","\"old\":[")
                .getBytes(StandardCharsets.UTF_8);
        index=withAsset(currentIndex,"pocket-catalog.js",catalog);
        checkResult(pages,BundledPages.Result.UNAVAILABLE);
        require(Arrays.equals(read(pages,"pocket-catalog.js",false),currentCatalog),"old catalog replaced guide");
        index=currentIndex;
        catalog=null;
        String scriptName="pocket-today.js", styleName="pocket-edition.css";
        byte[] currentScript=read(pages,scriptName,false);
        String script=new String(currentScript,StandardCharsets.UTF_8);
        String style=new String(read(pages,styleName,false),StandardCharsets.UTF_8);
        // 正向对照。正常更新仍可替换两项，当前页不热切换，下一次启动读取新快照。
        today=(script+"\n/* compatible */").getBytes(StandardCharsets.UTF_8);
        edition=(style+"\n/* compatible */").getBytes(StandardCharsets.UTF_8);
        index=withAsset(withAsset(currentIndex,scriptName,today),styleName,edition);
        checkResult(pages,BundledPages.Result.READY);
        require(Arrays.equals(read(pages,scriptName,false),currentScript),"mid-page navigation changed");
        BundledPages cold = new BundledPages(app);
        read(cold,"pocket.html",true);
        require(Arrays.equals(read(cold,scriptName,false),today),"compatible script rejected");
        require(Arrays.equals(read(cold,styleName,false),edition),"compatible style rejected");
        index=currentIndex;
        checkResult(pages,BundledPages.Result.CURRENT);
        today=null;
        edition=null;
        System.out.println("Today OK: refused old catalog, mixed nav/lab/guide JS and CSS, accepted compatible update");
    }

    /** 用真实课件作为底稿模拟分批发布，故意让旧入口也通过逐项摘要校验。只写入 JVM 临时缓存。 */
    private static void checkEdition(Context app, File work, String original, BundledPages pages, byte[] first)
            throws Exception {
        byte[] currentIndex = index;
        byte[] currentEntry = read(pages,"pocket.html",true);
        byte[] currentStyle = read(pages,"pocket-edition.css",false);
        File pointer = new File(work,"river-pages/"+digest(original.getBytes(StandardCharsets.UTF_8))+".json");
        // 线上缺少新样式时，拒绝整批清单。即使磁盘已有更早启动写下的同类缓存，也要切回内置 JS。
        String valid = new String(currentIndex,StandardCharsets.UTF_8);
        String old = valid.replaceFirst("(?m)^\\[\"pocket-edition\\.css\",[^\\n]+,\\n","");
        require(!old.equals(valid),"missing edition fixture");
        int previous = requests;
        index=old.getBytes(StandardCharsets.UTF_8);
        checkResult(pages,BundledPages.Result.UNAVAILABLE);
        require(requests==previous+1,"old index should stop before downloading assets");
        require(Arrays.equals(Files.readAllBytes(pointer.toPath()),currentIndex),"old index replaced good pointer");
        Files.write(pointer.toPath(),index);
        BundledPages cold = new BundledPages(app);
        read(cold,"pocket.html",true);
        require(Arrays.equals(read(cold,"pocket.js",false),first),"old cache should revert to bundled JS");
        require(Arrays.equals(read(cold,"pocket-edition.css",false),currentStyle),"missing bundled CSS fallback");

        // 清单中虽有新样式，但旧页面只有被注释的引用。失败时不得激活或覆盖已验证的快照。
        Files.write(pointer.toPath(),currentIndex);
        html="<!doctype html><!-- <link rel=\"stylesheet\" href=\"pocket-edition.css\"> --><body>old</body>"
                .getBytes(StandardCharsets.UTF_8);
        index=valid.replaceFirst("\\[\"pocket\\.html\",\\d+,\"[0-9a-f]+\"\\]",
                "[\"pocket.html\","+html.length+",\""+digest(html)+"\"]").getBytes(StandardCharsets.UTF_8);
        previous = requests;
        checkResult(pages,BundledPages.Result.UNAVAILABLE);
        require(requests==previous+2,"mixed entry fixture should verify downloaded HTML");
        require(Arrays.equals(Files.readAllBytes(pointer.toPath()),currentIndex),"old HTML replaced good pointer");
        require(Arrays.equals(read(pages,"pocket.html",true),currentEntry),"active entry changed");
        require(Arrays.equals(read(pages,"pocket.js",false),NEW_PAGE),"active lesson changed");
        Files.write(pointer.toPath(),index);
        cold = new BundledPages(app);
        require(Arrays.equals(read(cold,"pocket.html",true),currentEntry),"mixed entry fallback");
        require(Arrays.equals(read(cold,"pocket.js",false),first),"mixed cache should revert as a whole");

        // 兼容的入口仍可更新。不能简单冻结联网更新来“通过”旧版回退检查。
        html=(new String(currentEntry,StandardCharsets.UTF_8)+"\n<!-- compatible edition -->")
                .getBytes(StandardCharsets.UTF_8);
        index=valid.replaceFirst("\\[\"pocket\\.html\",\\d+,\"[0-9a-f]+\"\\]",
                "[\"pocket.html\","+html.length+",\""+digest(html)+"\"]").getBytes(StandardCharsets.UTF_8);
        checkResult(pages,BundledPages.Result.READY);
        cold = new BundledPages(app);
        require(Arrays.equals(read(cold,"pocket.html",true),html),"compatible entry should activate");
        require(Arrays.equals(read(cold,"pocket.js",false),NEW_PAGE),"compatible cache should survive restart");
        Files.write(pointer.toPath(),currentIndex);
        index=currentIndex;
        html=null;
        System.out.println("Reader edition OK: old and mixed snapshots refused on refresh and restart");
    }

    private static void test(File assets, File work) throws Exception {
        URL.setURLStreamHandlerFactory(protocol -> new URLStreamHandler() {
            @Override protected HttpsURLConnection openConnection(URL url) {
                if (!"https".equals(protocol)) throw new AssertionError("unsupported transport");
                return new MemoryResponse(url);
            }
        });
        Context app = new Context(assets,work);
        BundledPages pages = new BundledPages(app);
        String original = Files.readString(new File(assets,"reader-assets.json").toPath());
        Pattern pattern = Pattern.compile("\\[\"([a-z0-9._-]+)\",(\\d+),\"([a-f0-9]{64})\"\\]");
        Matcher rows = pattern.matcher(original);
        read(pages,"pocket.html",true);
        while (rows.find()) {
            byte[] bytes = read(pages,rows.group(1),false);
            require(bytes.length==Integer.parseInt(rows.group(2)) && digest(bytes).equals(rows.group(3)),"checksum");
            entries++;
        }
        require(entries>0 && entries==original.lines().count()-2,"index length");
        for (String old : new String[]{"cognition","cognition/","cognition/index.html"}) {
            String page = new String(read(pages,old,true),StandardCharsets.UTF_8);
            require(page.contains("location.replace('"+RiverSites.COGNITION+"'+location.search+location.hash)"),
                    "legacy same-origin navigation");
            require(pages.response(new WebResourceRequest(old,false))==null,"legacy main frame only");
        }
        require(pages.response(new WebResourceRequest("cognition/other.html",true))==null,"fixed legacy paths");
        for (String old : new String[]{"radar","radar/","radar/index.html","radar/archive.html",
                "radar/2026-12-28.html","radar/2026-12-29.html"}) {
            String page = new String(read(pages,old,true),StandardCharsets.UTF_8);
            String flat = RiverSites.radarMirror(old,true);
            require(page.contains("location.replace('"+RiverSites.START+flat+"'+location.search+location.hash)"),
                    "daily link keeps language and bookmark without an extra history entry");
            require(pages.response(new WebResourceRequest(old,false))==null,"daily main frame only");
            require(Arrays.equals(Files.readAllBytes(new File(assets,flat).toPath()),read(pages,flat,true)),
                    "offline daily HTML");
        }
        require(pages.response(new WebResourceRequest("radar/2026-12-01.html",true))==null,"original radar URL");
        require(pages.response(new WebResourceRequest("missing.html",false))==null,"unknown file");
        checkResult(pages,BundledPages.Result.ISOLATED);
        require(requests==0, "isolated started update");

        // 切换的是 JVM 工装中的非 final 选项。APK 每次构建只编译一个模式。
        ReaderBuild.ISOLATED=false;
        require(pages.response(new WebResourceRequest("radar/2026-12-29.html",true))==null,"live date URL");
        require(pages.response(new WebResourceRequest("radar/",true))==null,"live latest URL");
        byte[] first=read(pages,"pocket.js",false);
        checkResult(pages,BundledPages.Result.UNAVAILABLE);
        index=original.getBytes(StandardCharsets.UTF_8);
        checkResult(pages,BundledPages.Result.CURRENT);
        index=new byte[64*1024+1];
        checkResult(pages,BundledPages.Result.UNAVAILABLE);
        index=original.replace("\"pocket.js\"","\"../pocket.js\"").getBytes(StandardCharsets.UTF_8);
        checkResult(pages,BundledPages.Result.UNAVAILABLE);
        index=original.replace("\"pocket.html\"","\"unknown.html\"").getBytes(StandardCharsets.UTF_8);
        checkResult(pages,BundledPages.Result.UNAVAILABLE);
        // 旧站点尚未发齐认知课或离线日报时，整批保持原快照，避免安装后丢页。
        for (String missing : new String[]{"cognition.html","cognition-reader.css","cognition-reader.js",
                "cognition-lessons.js","cognition-figures.js","cognition-sync.js","pocket-cognition.js",
                "pocket-cognition.css","radar-index.html","radar-archive.html","radar-2026-12-28.html",
                "radar-2026-12-29.html","radar-reader.css","pocket-today.js"}) {
            index=original.replaceFirst("(?m)^\\[\""+Pattern.quote(missing)+"\",[^\\n]+,\\n","")
                    .getBytes(StandardCharsets.UTF_8);
            checkResult(pages,BundledPages.Result.UNAVAILABLE);
            require(Arrays.equals(Files.readAllBytes(new File(assets,missing).toPath()),read(pages,missing,false)),
                    "incomplete reader update");
        }
        index=original.replaceAll("\\[\"pocket.js\",\\d+,","[\"pocket.js\",2097153,").getBytes(StandardCharsets.UTF_8);
        checkResult(pages,BundledPages.Result.UNAVAILABLE);
        index=original.replaceAll("\\[\"pocket.js\",\\d+,\"[0-9a-f]+\"\\]",
                "[\"pocket.js\","+NEW_PAGE.length+",\""+digest(NEW_PAGE)+"\"]").getBytes(StandardCharsets.UTF_8);
        content=new byte[NEW_PAGE.length];
        checkResult(pages,BundledPages.Result.UNAVAILABLE);
        require(Arrays.equals(first,read(pages,"pocket.js",false)), "damaged replacement");
        content=NEW_PAGE;
        checkResult(pages,BundledPages.Result.READY);
        require(Arrays.equals(first,read(pages,"pocket.js",false)), "mid-page replacement");
        read(pages,"pocket.html",true);
        require(Arrays.equals(NEW_PAGE,read(pages,"pocket.js",false)), "new page");
        checkResult(pages,BundledPages.Result.CURRENT);
        checkShortcuts(app,work,original,pages,first);
        checkEdition(app,work,original,pages,first);
        index=null;
        checkResult(pages,BundledPages.Result.UNAVAILABLE);
        BundledPages recovered = new BundledPages(app);
        read(recovered,"pocket.html",true);
        require(Arrays.equals(NEW_PAGE,read(recovered,"pocket.js",false)), "offline restart");
        Files.write(new File(work,"river-pages/"+digest(NEW_PAGE)+".page").toPath(),new byte[]{1});
        BundledPages damaged = new BundledPages(app);
        read(damaged,"pocket.html",true);
        require(Arrays.equals(first,read(damaged,"pocket.js",false)), "fallback to APK");
        System.out.println("JVM BundledPages OK, verified assets="+entries+", isolated update requests=0, simulated requests="+requests);
    }

    public static void main(String[] args) {
        try {
            test(new File(args[0]),new File(args[1]));
        } catch (Throwable failure) {
            failure.printStackTrace();
            System.exit(1);
        }
        System.exit(0); // 结束仅用于本次用例的后台更新线程。
    }
}
