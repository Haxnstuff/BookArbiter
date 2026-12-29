package net.haxtech.folio;

import android.media.MediaDataSource;
import android.util.LruCache;
import java.io.DataInputStream;
import java.io.File;
import java.io.RandomAccessFile;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Seekable, memory-only input. Each range uses the current BookOrbit session. */
final class OnlineAudio extends MediaDataSource {
    private static final int BLOCK = 256 * 1024;
    private static final Pattern RANGE = Pattern.compile("bytes (\\d+)-(\\d+)/(\\d+)");
    private final LruCache<Long, byte[]> blocks = new LruCache<>(4);
    private final Orbit orbit;
    private final String path;
    private final File offline;
    private volatile long length;
    private volatile boolean closed;
    private volatile HttpURLConnection active;

    OnlineAudio(Orbit orbit, String path, long length, File offline) {
        this.offline = offline;
        this.orbit = orbit;
        this.path = path;
        this.length = length > 0 ? length : -1;
    }

    @Override public long getSize() { return length; }

    @Override public synchronized int readAt(long pos, byte[] dst, int offset, int size) throws IOException {
        if (closed || (length >= 0 && pos >= length)) return -1;
        if (size == 0) return 0;
        long start = pos - pos % BLOCK;
        byte[] data = blocks.get(start);
        if (data == null) {
            data = fetch(start);
            if (closed) return -1;
            blocks.put(start, data);
        }
        int index = (int)(pos - start);
        if (index >= data.length) return -1;
        int count = Math.min(data.length - index, size);
        System.arraycopy(data, index, dst, offset, count);
        return count;
    }

    private byte[] fetch(long start) throws IOException {
        // The download is atomically renamed only after all bytes are on disk.
        if (offline.isFile()) {
            try (RandomAccessFile file = new RandomAccessFile(offline, "r")) {
                length = file.length();
                if (start >= length) return new byte[0];
                byte[] data = new byte[(int)Math.min(BLOCK, length - start)];
                file.seek(start);
                file.readFully(data);
                return data;
            }
        }
        long end = start + BLOCK - 1;
        try {
            HttpURLConnection c = orbit.stream(path, "bytes=" + start + "-" + end);
            active = c;
            if (closed) throw new IOException("Playback stopped.");
            Matcher range = RANGE.matcher(String.valueOf(c.getHeaderField("Content-Range")));
            if (c.getResponseCode() != 206 || !range.matches() || Long.parseLong(range.group(1)) != start)
                throw new IOException("Expected a partial audio response.");
            length = Long.parseLong(range.group(3));
            end = Math.min(end, length - 1);
            if (end < start || Long.parseLong(range.group(2)) != end)
                throw new IOException("Invalid audio range.");
            byte[] block = new byte[(int)(end - start + 1)];
            try (DataInputStream in = new DataInputStream(c.getInputStream())) {
                in.readFully(block);
            }
            return block;
        } catch (Exception e) {
            throw new IOException("Unable to stream audio.", e);
        } finally {
            if (active != null) active.disconnect();
            active = null;
        }
    }

    @Override public void close() {
        closed = true;
        HttpURLConnection c = active;
        if (c != null) c.disconnect();
        blocks.evictAll();
    }
}
