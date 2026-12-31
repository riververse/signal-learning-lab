package android.content;

/** JVM 只驱动显式检查，跳过自动轮询。 */
public final class SharedPreferences {
    public long getLong(String key, long def) { return System.currentTimeMillis()+60000; }
    public SharedPreferences edit() { return this; }
    public SharedPreferences putLong(String key, long value) { return this; }
    public void apply() {}
}
