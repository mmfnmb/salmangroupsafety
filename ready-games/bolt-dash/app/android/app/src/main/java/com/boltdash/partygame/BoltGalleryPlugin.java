package com.boltdash.partygame;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

// Saves a photo taken in the game into the phone's pictures (Pictures/Bolt Dash), so it shows in the gallery.
// Android 10 and newer need no permission for this; older phones ask once.
@CapacitorPlugin(
    name = "BoltGallery",
    permissions = { @Permission(strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE }, alias = "storage") }
)
public class BoltGalleryPlugin extends Plugin {

    @PluginMethod
    public void save(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q && getPermissionState("storage") != PermissionState.GRANTED) {
            requestPermissionForAlias("storage", call, "storageAnswer");
            return;
        }
        write(call);
    }

    @PermissionCallback
    private void storageAnswer(PluginCall call) {
        if (getPermissionState("storage") == PermissionState.GRANTED) write(call);
        else call.reject("declined", "declined");
    }

    private void write(PluginCall call) {
        String data = call.getString("data");
        String name = call.getString("name", "bolt-dash-photo-" + System.currentTimeMillis() + ".jpg");
        if (data == null || data.isEmpty()) { call.reject("no photo"); return; }
        name = name.replaceAll("[^A-Za-z0-9._-]", "_");
        try {
            byte[] bytes = Base64.decode(data, Base64.DEFAULT);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver r = getContext().getContentResolver();
                ContentValues v = new ContentValues();
                v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
                v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Bolt Dash");
                v.put(MediaStore.Images.Media.IS_PENDING, 1);
                Uri uri = r.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                if (uri == null) { call.reject("could not save"); return; }
                try (OutputStream o = r.openOutputStream(uri)) { if (o == null) throw new Exception("no stream"); o.write(bytes); }
                v.clear(); v.put(MediaStore.Images.Media.IS_PENDING, 0); r.update(uri, v, null, null);
            } else {
                File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES), "Bolt Dash");
                if (!dir.exists() && !dir.mkdirs()) { call.reject("could not save"); return; }
                File f = new File(dir, name);
                try (FileOutputStream o = new FileOutputStream(f)) { o.write(bytes); }
                MediaScannerConnection.scanFile(getContext(), new String[] { f.getAbsolutePath() }, new String[] { "image/jpeg" }, null);
            }
            JSObject ret = new JSObject(); ret.put("saved", true); call.resolve(ret);
        } catch (Exception e) {
            call.reject("could not save", e);
        }
    }
}
