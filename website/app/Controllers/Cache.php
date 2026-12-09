<?php

namespace Controllers;

class Cache
{
    private const CLEAR_KEY = '8055bca4833648b8954bed4cfe2b1bc9';

    public function clearPricing(\Base $f3): void
    {
        if (!hash_equals(self::CLEAR_KEY, (string) $f3->get('GET.key'))) {
            $f3->error(404);
            return;
        }

        $file = $f3->get('APP.cache_dir') . '/pricing.json';
        $old = null;
        if (is_file($file)) {
            $data = json_decode((string) file_get_contents($file), true);
            $old = is_array($data) ? ($data['fetched_at'] ?? null) : null;
        }

        (new \Services\PricingCache($f3))->refresh();

        $data = is_file($file) ? json_decode((string) file_get_contents($file), true) : null;
        $new = is_array($data) ? ($data['fetched_at'] ?? null) : null;
        $groups = is_array($data['services'] ?? null) ? count(array_filter($data['services'], 'is_array')) : 0;

        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        header('X-Robots-Tag: noindex');

        if (!$new || ($groups === 0 && $old === null)) {
            http_response_code(502);
            echo json_encode(['ok' => false, 'error' => 'refresh failed: API fetch returned no service data']);
            return;
        }

        if ($groups === 0) {
            @unlink($file);
            @unlink($file . '.lock');
            http_response_code(502);
            echo json_encode([
                'ok' => false,
                'error' => 'refresh failed: API fetch returned no service data; stale cache deleted, next page hit retries',
                'previous_fetch' => $old,
            ]);
            return;
        }

        @unlink($file . '.lock');
        echo json_encode([
            'ok' => true,
            'previous_fetch' => $old,
            'fetched_at' => $new,
            'service_groups' => $groups,
            'packages' => is_array($data['packages'] ?? null) ? count($data['packages']) : 0,
        ]);
    }
}
