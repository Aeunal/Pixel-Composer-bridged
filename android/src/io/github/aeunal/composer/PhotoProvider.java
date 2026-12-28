package io.github.aeunal.composer;

import android.content.*;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;

/** One private, random cache file per camera intent. No storage permission. */
public final class PhotoProvider extends ContentProvider {
    static File file(Context context, Uri uri) throws FileNotFoundException {
        String name = uri.getLastPathSegment();
        if (!(context.getPackageName()+".photos").equals(uri.getAuthority())
                || uri.getPathSegments().size()!=1 || name==null
                || !name.matches("capture-[0-9a-f-]{36}\\.jpg")) throw new FileNotFoundException();
        return new File(context.getCacheDir(),name);
    }
    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri uri) { return "image/jpeg"; }
    @Override public ParcelFileDescriptor openFile(Uri uri,String mode) throws FileNotFoundException {
        File f=file(getContext(),uri);
        if(!f.isFile())throw new FileNotFoundException();
        return ParcelFileDescriptor.open(f,ParcelFileDescriptor.parseMode(mode));
    }
    @Override public Cursor query(Uri uri,String[] columns,String selection,String[] args,String order) {
        try {
            File f=file(getContext(),uri);
            if(columns==null)columns=new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE};
            MatrixCursor cursor=new MatrixCursor(columns);
            MatrixCursor.RowBuilder row=cursor.newRow();
            for(String col:columns) {
                if(OpenableColumns.DISPLAY_NAME.equals(col))row.add("Camera.jpg");
                else if(OpenableColumns.SIZE.equals(col))row.add(f.length());
                else row.add(null);
            }
            return cursor;
        } catch (FileNotFoundException e) { return null; }
    }
    @Override public Uri insert(Uri uri,ContentValues values){ throw new UnsupportedOperationException(); }
    @Override public int update(Uri uri,ContentValues v,String s,String[] args){ throw new UnsupportedOperationException(); }
    @Override public int delete(Uri uri,String s,String[] args){ throw new UnsupportedOperationException(); }
}
