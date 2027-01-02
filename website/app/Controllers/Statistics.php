<?php

namespace Controllers;

class Statistics extends Base
{
    private const PALETTE = 10;

    private const FALLBACK = [
        'translation' => [
            'deepl2' => ['name' => 'DeepL v2', 'price' => 0.0003],
        ],
    ];

    private const EXTRA_FLAGS = [
        'pt-pt' => 'pt',
        'zh' => 'cn',
        'es-mx' => 'mx',
        'bn' => 'bd',
        'ta' => 'in',
        'te' => 'in',
        'ka' => 'ge',
        'hy' => 'am',
        'kk' => 'kz',
        'mn' => 'mn',
        'my' => 'mm',
        'km' => 'kh',
        'si' => 'lk',
        'ne' => 'np',
        'sw' => 'tz',
        'eu' => 'es',
        'cy' => 'gb-wls',
        'ga' => 'ie',
        'gd' => 'gb-sct',
        'lb' => 'lu',
        'am' => 'et',
        'so' => 'so',
        'ps' => 'af',
        'sd' => 'pk',
        'ml' => 'in',
        'mr' => 'in',
        'kn' => 'in',
        'gu' => 'in',
        'pa' => 'in',
    ];

    public function index(\Base $f3): void
    {
        $f3->set('page_title', $f3->get('statistics.title'));
        $f3->set('page_description', $f3->get('statistics.meta_description'));
        $f3->set('stats_url', (string) $f3->get('APP.stats_url'));

        $raw = (new \Services\StatsCache($f3))->get();
        $hasData = is_array($raw['transcription'] ?? null) && is_array($raw['translation'] ?? null);
        $f3->set('stats_ssr', $hasData);

        if ($hasData) {
            $locale = (string) $f3->get('locale');
            $meta = $this->loadModelMeta($f3);
            $languages = (array) $f3->get('APP.languages');
            $websiteLabel = (string) $f3->get('statistics.website_label');
            $autoLabel = (string) $f3->get('statistics.auto_lang');

            $f3->set('donut_transcription', $this->buildDonut($raw['transcription'] ?? [], 'model', 'transcription', $meta, $websiteLabel, $locale));
            $f3->set('donut_translation', $this->buildDonut($raw['translation'] ?? [], 'model', 'translation', $meta, $websiteLabel, $locale));
            $f3->set('donut_clients', $this->buildDonut($raw['app_clients'] ?? [], 'client', null, $meta, $websiteLabel, $locale));

            $f3->set('bars_transcription_langs', $this->buildBars($raw['transcription_langs'] ?? [], $languages, $autoLabel, $locale));
            $f3->set('bars_source_langs', $this->buildBars($raw['source_langs'] ?? [], $languages, $autoLabel, $locale));
            $f3->set('bars_target_langs', $this->buildBars($raw['target_langs'] ?? [], $languages, $autoLabel, $locale));
        } else {
            $f3->set('donut_transcription', []);
            $f3->set('donut_translation', []);
            $f3->set('donut_clients', []);
            $f3->set('bars_transcription_langs', []);
            $f3->set('bars_source_langs', []);
            $f3->set('bars_target_langs', []);
        }

        $this->render($f3, 'statistics.html', '/statistics');
    }

    private function loadModelMeta(\Base $f3): array
    {
        $meta = [
            'transcription' => ['names' => [], 'prices' => []],
            'translation' => ['names' => [], 'prices' => []],
        ];
        $services = (new \Services\PricingCache($f3))->raw();
        $svKeys = ['transcription' => 'Transcription', 'translation' => 'Translation'];
        foreach ($svKeys as $kind => $svKey) {
            $list = $services[$svKey] ?? null;
            if (!is_array($list)) {
                continue;
            }
            foreach ($list as $item) {
                if (!is_array($item) || empty($item['name'])) {
                    continue;
                }
                $id = (string) $item['name'];
                if (!isset($meta[$kind]['names'][$id]) && !empty($item['display_name'])) {
                    $meta[$kind]['names'][$id] = (string) $item['display_name'];
                }
                if (!isset($meta[$kind]['prices'][$id]) && isset($item['price']) && is_numeric($item['price'])) {
                    $meta[$kind]['prices'][$id] = (float) $item['price'];
                }
            }
        }
        return $meta;
    }

    private function buildDonut(array $rows, string $valueKey, ?string $kind, array $meta, string $websiteLabel, string $locale): array
    {
        $out = [];
        $acc = 0.0;
        foreach (array_values($rows) as $i => $row) {
            if (!is_array($row) || !isset($row[$valueKey])) {
                continue;
            }
            $id = (string) $row[$valueKey];
            $share = isset($row['share']) && is_numeric($row['share']) ? (float) $row['share'] : 0.0;
            $color = 'var(--sc-' . (($i % self::PALETTE) + 1) . ')';

            if ($kind !== null) {
                $name = $meta[$kind]['names'][$id] ?? (self::FALLBACK[$kind][$id]['name'] ?? $id);
                $price = $meta[$kind]['prices'][$id] ?? (self::FALLBACK[$kind][$id]['price'] ?? null);
                $cost = $price !== null
                    ? '≈ ' . $this->fmtNumber($kind === 'transcription' ? $price * 60 : $price * 1000, $locale, 2)
                    : '';
            } else {
                $name = ($id === 'website' && $websiteLabel !== '') ? $websiteLabel : $id;
                $cost = '';
            }

            $out[] = [
                'id' => $id,
                'name' => $name,
                'cost' => $cost,
                'share_fmt' => $this->fmtNumber($share, $locale, 1) . ' %',
                'color' => $color,
                'dasharray' => $share . ' ' . (100 - $share),
                'dashoffset' => (string) (25 - $acc),
            ];
            $acc += $share;
        }
        return $out;
    }

    private function buildBars(array $rows, array $languages, string $autoLabel, string $locale): array
    {
        $out = [];
        foreach ($rows as $row) {
            if (!is_array($row) || !isset($row['lang'])) {
                continue;
            }
            $code = strtolower((string) $row['lang']);
            $share = isset($row['share']) && is_numeric($row['share']) ? (float) $row['share'] : 0.0;
            $isAuto = $code === 'auto';
            $name = $isAuto ? ($autoLabel !== '' ? $autoLabel : $code) : $this->langName($code, $languages, $locale);
            $flag = $isAuto ? '' : ($languages[$code]['flag'] ?? self::EXTRA_FLAGS[$code] ?? $this->derivedFlag($code, $languages) ?? 'xx');

            $out[] = [
                'code' => $code,
                'is_auto' => $isAuto,
                'name' => $name,
                'flag' => $flag,
                'width' => max($share, 0.0),
                'share_fmt' => $this->fmtNumber($share, $locale, 1) . ' %',
            ];
        }
        return $out;
    }

    private function derivedFlag(string $code, array $languages): ?string
    {
        if (preg_match('/^([a-z]{2,8})-([a-z]{2})$/', $code, $m)) {
            return $m[2];
        }
        $base = explode('-', $code)[0];
        return $languages[$base]['flag'] ?? self::EXTRA_FLAGS[$base] ?? null;
    }

    private function langName(string $code, array $languages, string $locale): string
    {
        if (class_exists('\Locale')) {
            $display = \Locale::getDisplayLanguage($code, $locale);
            if ($display !== '' && strtolower($display) !== $code) {
                return $display;
            }
        }
        if (isset($languages[$code]['label'])) {
            return (string) $languages[$code]['label'];
        }
        return strtoupper($code);
    }

    private function fmtNumber(float $value, string $locale, int $maxDecimals): string
    {
        if (class_exists('\NumberFormatter')) {
            $nf = new \NumberFormatter($locale, \NumberFormatter::DECIMAL);
            $nf->setAttribute(\NumberFormatter::MAX_FRACTION_DIGITS, $maxDecimals);
            $nf->setAttribute(\NumberFormatter::MIN_FRACTION_DIGITS, 0);
            $formatted = $nf->format($value);
            if ($formatted !== false) {
                return $formatted;
            }
        }
        return rtrim(rtrim(number_format($value, $maxDecimals, '.', ''), '0'), '.');
    }
}
