package io.github.riververse.reader;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.spec.X509EncodedKeySpec;
import java.util.Arrays;
import java.util.Base64;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** 不依赖 Android 运行时的白名单，供 WebView 与本机 JVM 用例共同调用。 */
final class ReaderPolicy {
    static final String EXPORT = RiverSites.START + "river-device.json";
    private static final Set<String> ROUTES = new LinkedHashSet<>(Arrays.asList(
            "/v1/progress", "/v2/pair", "/v2/sync/capabilities",
            "/v2/sync/snapshot", "/v2/sync/pull", "/v2/sync/push",
            "/v2/device/scopes", "/v2/device/unbind", "/v2/privacy/delete"));
    // 管理、投递和教师回传不属于手机协议。来源与路径校验不能替代中转的设备签名和分项授权。
    private static final Set<String> POCKET_ROUTES = new LinkedHashSet<>(ROUTES);
    private static final Set<String> COGNITION_ROUTES = new LinkedHashSet<>();
    static {
        // 共用进度脚本可能补发升级前已有的技术待发项，仍沿用原来的 v1 校验。
        COGNITION_ROUTES.add("/v1/progress");
        for (String action : new String[]{"submissions","changes","withdraw","delete","settings"}) {
            String route = "/v2/cognition/" + action;
            COGNITION_ROUTES.add(route);
            POCKET_ROUTES.add(route);
        }
    }
    private static final Pattern RECORD = Pattern.compile(
            "\"([0-9a-f]{32})[.]([A-Za-z0-9+_]{122}==)[.]([0-9a-f]{16})\"");

    private ReaderPolicy() {}

    /** 提取站内精确入口。忽略书签和查询，保留原始路径，拒绝其他同源项目和编码别名。 */
    private static String documentOf(String page) {
        if (!RiverSites.isInternal(page) || !page.startsWith(RiverSites.START)) return null;
        return page.substring(RiverSites.START.length()).split("[?#]", 2)[0];
    }

    /** 所有同步入口的权限在此处收敛。日报、旧目录跳转页和其他学科默认没有中转权限。 */
    private static Set<String> routesFor(String name) {
        if ("pocket.html".equals(name)) return POCKET_ROUTES;
        if ("cognition.html".equals(name)) return COGNITION_ROUTES;
        if ("".equals(name) || "index.html".equals(name) || "signal-book.html".equals(name)) return ROUTES;
        return Collections.emptySet();
    }

    /** 这些入口可接收前后台事件，便于恢复待发队列。 */
    static boolean learningPage(String page) {
        return !routesFor(documentOf(page)).isEmpty();
    }

    /** 页面响应头与原生拦截器共用一组路径。未配置时禁止发起连接。 */
    static String connectSources(String name) {
        if (ReaderBuild.ORIGIN.isEmpty()) return "'none'";
        StringBuilder sources = new StringBuilder();
        for (String route : routesFor(name)) sources.append(' ').append(ReaderBuild.ORIGIN).append(route);
        return sources.length() == 0 ? "'none'" : sources.toString().trim();
    }

    /**
     * 只允许指定入口的后台提交和预检。原样匹配完整来源及路径，查询、片段、相似主机、
     * 转义、重定向、页面导航一律拒绝。请求体与密钥留在 WebView，TLS 和 CORS 仍由系统验证。
     */
    static boolean relay(String page, String url, String method, boolean mainFrame, boolean redirect) {
        String origin = ReaderBuild.ORIGIN;
        if (mainFrame || redirect || origin.isEmpty() || url == null || !url.startsWith(origin)
                || !("POST".equals(method) || "OPTIONS".equals(method))) return false;
        return routesFor(documentOf(page)).contains(url.substring(origin.length()));
    }

    /**
     * 从固定脚本的返回值重建登记 JSON。仅接收浏览器生成的 P-256 SPKI 公钥与两个编号，
     * 任何字段异常均不弹出文件选择器。参数不是通用 JSON，无法夹带路径、草稿或额外属性。
     */
    static byte[] registration(String result) {
        if (result == null || result.length() > 180 || ReaderBuild.ORIGIN.isEmpty()) return null;
        Matcher parts = RECORD.matcher(result);
        if (!parts.matches() || !ReaderBuild.TARGET.equals(parts.group(3))) return null;
        String publicKey = parts.group(2).replace('_', '/');
        if (!publicKey.startsWith("MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE")) return null;
        try {
            byte[] key = Base64.getDecoder().decode(publicKey);
            if (!Base64.getEncoder().encodeToString(key).equals(publicKey)) return null;
            KeyFactory.getInstance("EC").generatePublic(new X509EncodedKeySpec(key));
        } catch (GeneralSecurityException | IllegalArgumentException invalid) {
            return null;
        }
        return ("{\"deviceId\":\"" + parts.group(1) + "\",\"publicKey\":\"" + publicKey
                + "\",\"target\":\"" + parts.group(3) + "\"}\n").getBytes(StandardCharsets.UTF_8);
    }
}
