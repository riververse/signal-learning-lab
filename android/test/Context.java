package android.content;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;

/** JVM 沙盒只给测试课件和临时缓存，不访问设备数据。 */
public final class Context {
    public static final int MODE_PRIVATE = 0;
    private final File assets, cache;

    public Context(File assets, File cache) { this.assets = assets; this.cache = cache; }
    public Context getApplicationContext() { return this; }
    public File getNoBackupFilesDir() { return cache; }
    public Context getAssets() { return this; }
    public InputStream open(String name) throws IOException { return new FileInputStream(new File(assets,name)); }
    public SharedPreferences getSharedPreferences(String name, int mode) { return new SharedPreferences(); }
}
