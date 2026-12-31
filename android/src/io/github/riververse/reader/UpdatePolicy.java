package io.github.riververse.reader;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Map;

/**
 * 阅读器安装包的渠道、清单校验和版本判定。类本身不操作 Android 窗口或网络，
 * 因此可以在独立 JVM 上验证降级、异常输入和隔离包零外部访问。
 */
final class UpdatePolicy {
    static final String INDEX = RiverSites.START + "android-latest.json";
    static final String RELEASES = "https://github.com/riververse/signal-learning-lab/releases";
    static final int MAX_BYTES = 16 * 1024;
    private static final String NAME = "(?:0|[1-9][0-9]{0,5})(?:\\.(?:0|[1-9][0-9]{0,5})){2}";

    enum State { CURRENT, NEWER, AHEAD, INVALID }
    enum Scenario { CHECK, AVAILABLE, OFFLINE }
    interface Source { byte[] fetch() throws IOException; }
    private UpdatePolicy() {}

    /**
     * 默认检查从已安装的构建类型选择渠道。测试版始终在内存中产生清单，交给正式版相同的
     * 解析和比较代码。模拟入口在正式版无效，失败时也不能从一种渠道切到另一种。
     */
    static byte[] load(boolean isolated, Scenario scenario, long code, String installed, Source online) throws IOException {
        if (!isolated) {
            if (scenario != Scenario.CHECK) throw new IOException("正式版不允许演示渠道");
            return online.fetch();
        }
        if (scenario == Scenario.OFFLINE) throw new IOException("本机模拟无法读取清单");
        String name = numericName(installed);
        if (!name.matches(NAME) || code < 1) throw new IOException("无法识别本地版本");
        if (scenario == Scenario.AVAILABLE) {
            int dot = name.lastIndexOf('.') + 1;
            name = name.substring(0, dot) + (Integer.parseInt(name.substring(dot)) + 1);
            code++;
        }
        // 这是用于观察状态变化的虚构元数据。面板不展示测试摘要，不提供下载或安装操作。
        String mock = "{\"versionCode\":" + code + ",\"versionName\":\"" + name + "\",\"size\":1000000,"
                + "\"sha256\":\"0000000000000000000000000000000000000000000000000000000000000000\","
                + "\"notes\":\"仅用于观察新版提示\"}";
        return mock.getBytes(StandardCharsets.UTF_8);
    }

    /** 拒绝超出长度的响应，不依赖外部返回的 Content-Length。流由调用方释放。 */
    static byte[] readLimited(InputStream stream) throws IOException {
        ByteArrayOutputStream data = new ByteArrayOutputStream();
        byte[] buf = new byte[1024];
        int count;
        while ((count = stream.read(buf)) != -1) {
            if (Thread.currentThread().isInterrupted() || data.size() + count > MAX_BYTES) {
                throw new IOException("版本清单不可用");
            }
            data.write(buf, 0, count);
        }
        return data.toByteArray();
    }

    private static String numericName(String installed) {
        return installed == null ? "" : installed.replaceFirst("-isolated\\z", "");
    }

    /** 只从校验过的版本号构造本项目 GitHub Release 文件地址，不采纳清单提供的链接。 */
    static final class Release {
        final String name, notes, hash;
        final long code, size;

        Release(Map<String, String> fields) throws IOException {
            name = fields.get("versionName");
            String description = fields.getOrDefault("notes", "");
            hash = fields.get("sha256");
            String version = fields.get("versionCode"), bytes = fields.get("size");
            if (name == null || !name.matches(NAME)
                    || version == null || !version.matches("[1-9][0-9]{0,9}")
                    || bytes == null || !bytes.matches("[1-9][0-9]{0,9}")
                    || hash == null || !hash.matches("[a-fA-F0-9]{64}")
                    || description == null || description.length() > 600) {
                throw new IOException("版本清单不完整");
            }
            notes = description.trim();
            code = Long.parseLong(version);
            size = Long.parseLong(bytes);
            if (code > Integer.MAX_VALUE) throw new IOException("版本号超出范围");
        }

        /**
         * 内部版本码和三段数字均同向才视为更新。举例，清单名称变大、内部版本码未变，
         * 可能是发布清单写错。返回 INVALID 要求重新核实，不允许下载替换。
         */
        State compare(long installedCode, String installedName) {
            String current = numericName(installedName);
            if (installedCode <= 0 || !current.matches(NAME)) return State.INVALID;
            String[] from = current.split("\\."), to = name.split("\\.");
            int order = 0;
            for (int i = 0; i < from.length && order == 0; i++) {
                order = Integer.compare(Integer.parseInt(to[i]), Integer.parseInt(from[i]));
            }
            if (order != Long.compare(code, installedCode)) return State.INVALID;
            return order == 0 ? State.CURRENT : order > 0 ? State.NEWER : State.AHEAD;
        }

        String downloadUrl() {
            return RELEASES + "/download/river-android-v" + name + "/River-" + name + ".apk";
        }
    }
}
