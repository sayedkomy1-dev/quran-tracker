package online.welivequran.maqraa;

import android.content.Context;
import android.net.Uri;
import android.util.Base64;

import java.io.File;
import java.io.FileOutputStream;

/** Writes the picture the page drew into a private file the share sheet can read. */
public class ShareStore {
    static Uri writeImage(Context ctx, String base64, String filename) {
        try {
            String clean = base64.startsWith("data:") ? base64.substring(base64.indexOf(',') + 1) : base64;
            byte[] bytes = Base64.decode(clean, Base64.DEFAULT);
            if (bytes == null || bytes.length == 0) return null;
            File dir = new File(ctx.getCacheDir(), "share");
            if (!dir.exists() && !dir.mkdirs()) return null;
            String name = filename == null || filename.length() == 0 ? "maqraa.png" : filename.replaceAll("[^A-Za-z0-9._-]", "_");
            File out = new File(dir, name);
            FileOutputStream fos = new FileOutputStream(out);
            try { fos.write(bytes); } finally { fos.close(); }
            return androidx.core.content.FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", out);
        } catch (Throwable t) {
            return null;
        }
    }
}
