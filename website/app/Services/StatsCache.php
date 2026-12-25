<?php

namespace Services;

class StatsCache
{
    private string $file;

    public function __construct(private \Base $f3)
    {
        $this->file = $f3->get('APP.cache_dir') . '/statistics.json';
    }

    public function get(): array
    {
        $this->ensureFresh();
        if (!is_file($this->file)) {
            return [];
        }
        $data = json_decode((string) file_get_contents($this->file), true);
        return is_array($data['stats'] ?? null) ? $data['stats'] : [];
    }

    private function ensureFresh(): void
    {
        if (!$this->stale()) {
            return;
        }
        $dir = dirname($this->file);
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }
        $lock = fopen($this->file . '.lock', 'c');
        if (!$lock) {
            return;
        }
        if (flock($lock, LOCK_EX | LOCK_NB)) {
            try {
                if ($this->stale()) {
                    $this->refresh();
                }
            } finally {
                flock($lock, LOCK_UN);
            }
        }
        fclose($lock);
    }

    private function stale(): bool
    {
        if (!is_file($this->file)) {
            return true;
        }
        $data = json_decode((string) file_get_contents($this->file), true);
        if (!is_array($data) || !array_key_exists('stats', $data)) {
            return true;
        }
        return time() - (int) ($data['fetched_at'] ?? 0) >= (int) $this->f3->get('APP.stats_cache_ttl');
    }

    public function refresh(): void
    {
        $url = trim((string) $this->f3->get('APP.stats_url'));
        if ($url === '') {
            return;
        }

        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_CUSTOMREQUEST => 'GET',
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_MAXREDIRS => 5,
            CURLOPT_TIMEOUT => 10,
            CURLOPT_HTTPHEADER => ['Accept: application/json'],
        ]);
        $body = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        $decoded = $code >= 200 && $code < 300 ? json_decode((string) $body, true) : null;
        if (!is_array($decoded) || !is_array($decoded['transcription'] ?? null) || !is_array($decoded['translation'] ?? null)) {
            $this->markFailedAttempt();
            return;
        }

        file_put_contents(
            $this->file,
            json_encode(['fetched_at' => time(), 'stats' => $decoded], JSON_PRETTY_PRINT),
            LOCK_EX
        );
    }

    private function markFailedAttempt(): void
    {
        $data = is_file($this->file) ? json_decode((string) file_get_contents($this->file), true) : [];
        file_put_contents(
            $this->file,
            json_encode([
                'fetched_at' => time(),
                'stats' => is_array($data['stats'] ?? null) ? $data['stats'] : [],
            ], JSON_PRETTY_PRINT),
            LOCK_EX
        );
    }
}
