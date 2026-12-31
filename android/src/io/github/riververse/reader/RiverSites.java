package io.github.riververse.reader;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;

/** 将站内阅读、外部 HTTPS 资料和不支持的地址分开。导航及网络请求均检查同一份目录。 */
final class RiverSites {
    static final String START = "https://riververse.github.io/signal-learning-lab/start/";
    static final String HOME = START + "pocket.html";
    static final String CHECK_UPDATE = START + "check-update.html";
    static final String REMINDERS = START + "river-reminders.html";
    static final String COGNITION = START + "cognition.html";
    static final Set<String> RADAR_DOCUMENTS = Collections.unmodifiableSet(new HashSet<>(Arrays.asList(
            "radar-index.html", "radar-archive.html", "radar-2026-12-28.html", "radar-2026-12-29.html")));
    private static final Set<String> REPOS = new HashSet<>(Arrays.asList(
            "signal-learning-lab", "sensor-engineering-lab", "ai-fieldnotes",
            "hardware-learning-lab", "mcu-software-lab", "culinary-learning-lab",
            "photography-learning-lab"));

    private RiverSites() {}

    /** 只匹配旧版的固定目录入口，不把目录下其他页面或编码后的相似路径当作认知课。 */
    static boolean oldCognitionEntry(String name) {
        return "cognition".equals(name) || "cognition/".equals(name) || "cognition/index.html".equals(name);
    }

    /**
     * 只把隔离包中已核对的旧日报路径转换成随包副本。输入为 start/ 下未经解码的相对路径。
     * 没有离线副本时返回 null，避免展示其他日期的内容。正式版保留原 HTTPS 存档地址。
     */
    static String radarMirror(String name, boolean isolated) {
        if (!isolated) return null;
        if ("radar".equals(name) || "radar/".equals(name)) return "radar-index.html";
        if (name == null || !name.startsWith("radar/")) return null;
        String candidate = "radar-" + name.substring("radar/".length());
        return RADAR_DOCUMENTS.contains(candidate) ? candidate : null;
    }

    /** 只允许已打包的日报页面使用固定返回链接，不能由参数或外部 Intent 指定跳转目标。 */
    static boolean radarBack(String page, String destination, boolean isolated) {
        if (!isolated || !(HOME + "#radar-back").equals(destination)
                || !isInternal(page) || !page.startsWith(START)) return false;
        String name = page.substring(START.length()).split("[?#]", 2)[0];
        return RADAR_DOCUMENTS.contains(name);
    }

    /** 页内书签不产生主文档请求。比对迟到的网页回调时忽略片段，保留查询条件。 */
    static boolean sameDocument(String a, String b) {
        if (a == null || b == null) return false;
        int left = a.indexOf('#'), right = b.indexOf('#');
        return (left < 0 ? a : a.substring(0, left)).equals(right < 0 ? b : b.substring(0, right));
    }

    /** 返回可交给浏览器的 HTTPS 地址。拒绝嵌入账号、非标准端口与解析失败的输入。 */
    static URI secureUrl(String address) {
        if (address == null || address.isEmpty()) return null;
        try {
            URI uri = new URI(address);
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null
                    || uri.getRawUserInfo() != null || (uri.getPort() != -1 && uri.getPort() != 443)) {
                return null;
            }
            return uri;
        } catch (URISyntaxException invalid) {
            return null;
        }
    }

    /** 对完整主机和第一个路径段做精确匹配，排除点段、反斜线和二次解码的歧义。 */
    static boolean isInternal(String address) {
        URI uri = secureUrl(address);
        if (uri == null || !("riververse.github.io".equalsIgnoreCase(uri.getRawAuthority())
                || "riververse.github.io:443".equalsIgnoreCase(uri.getRawAuthority()))) return false;
        String path = uri.getPath();
        if (path == null || !path.startsWith("/") || uri.getRawPath().contains("%2F")
                || uri.getRawPath().contains("%2f") || path.contains("\\") || path.contains("%")
                || path.indexOf(0) >= 0 || path.contains("//")) return false;
        String[] parts = path.split("/");
        if (parts.length < 2 || !REPOS.contains(parts[1])) return false;
        for (String part : parts) {
            if (".".equals(part) || "..".equals(part)) return false;
        }
        return true;
    }
}
