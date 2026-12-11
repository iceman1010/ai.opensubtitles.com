<?php

namespace Controllers;

class Pricing extends Base
{
    private const EXAMPLES = [
        ['id' => 'matrix', 'feature_id' => 646193, 'title' => 'The Matrix', 'series' => null, 'se' => null, 'year' => 1999, 'runtime_min' => 136, 'cues' => 1279, 'characters' => 39217, 'words' => 7636],
        ['id' => 'inception', 'feature_id' => 554572, 'title' => 'Inception', 'series' => null, 'se' => null, 'year' => 2010, 'runtime_min' => 148, 'cues' => 1746, 'characters' => 64225, 'words' => 12352],
        ['id' => 'toystory', 'feature_id' => 517435, 'title' => 'Toy Story', 'series' => null, 'se' => null, 'year' => 1995, 'runtime_min' => 81, 'cues' => 1143, 'characters' => 39181, 'words' => 7712],
        ['id' => 'monorail', 'feature_id' => 29505, 'title' => 'Marge vs. the Monorail', 'series' => 'The Simpsons', 'se' => 'S04 E12', 'year' => 1993, 'runtime_min' => 22, 'cues' => 362, 'characters' => 14202, 'words' => 2752],
        ['id' => 'lastexit', 'feature_id' => 29515, 'title' => 'Last Exit to Springfield', 'series' => 'The Simpsons', 'se' => 'S04 E17', 'year' => 1993, 'runtime_min' => 24, 'cues' => 328, 'characters' => 12199, 'words' => 2363],
        ['id' => 'dinnerparty', 'feature_id' => 74791, 'title' => 'Dinner Party', 'series' => 'The Office', 'se' => 'S04 E13', 'year' => 2008, 'runtime_min' => 22, 'cues' => 447, 'characters' => 14886, 'words' => 2969],
        ['id' => 'ozymandias', 'feature_id' => 178979, 'title' => 'Ozymandias', 'series' => 'Breaking Bad', 'se' => 'S05 E14', 'year' => 2013, 'runtime_min' => 47, 'cues' => 545, 'characters' => 16152, 'words' => 3279],
        ['id' => 'hardhome', 'feature_id' => 278358, 'title' => 'Hardhome', 'series' => 'Game of Thrones', 'se' => 'S05 E08', 'year' => 2015, 'runtime_min' => 62, 'cues' => 658, 'characters' => 20888, 'words' => 4175],
    ];

    private const EXAMPLE_GROUPS = ['Transcription' => 'runtime_min', 'Translation' => 'characters'];

    public function index(\Base $f3): void
    {
        $cache = new \Services\PricingCache($f3);
        $f3->set('services', $cache->get());
        $f3->set('packages', $cache->packages());
        $this->setExamples($f3, $cache->raw());
        $f3->set('page_title', $f3->get('pricing.title'));
        $f3->set('page_description', $f3->get('pricing.meta_description'));
        $this->render($f3, 'pricing.html', '/pricing');
    }

    private function setExamples(\Base $f3, array $services): void
    {
        if ($services === []) {
            return;
        }

        $movies = [];
        foreach (self::EXAMPLES as $movie) {
            $movie['poster'] = self::posterUrl((int) $movie['feature_id']);
            unset($movie['feature_id']);
            $movies[] = $movie;
        }
        $default = $movies[0]['id'];
        foreach ($movies as &$movie) {
            $movie['checked_attr'] = $movie['id'] === $default ? ' checked' : '';
        }
        unset($movie);

        $units = [];
        foreach ($movies as $movie) {
            if ($movie['id'] === $default) {
                foreach (self::EXAMPLE_GROUPS as $group => $field) {
                    $units[$group] = $group === 'Transcription' ? $movie[$field] * 60 : $movie[$field];
                }
            }
        }

        $rows = [];
        foreach (self::EXAMPLE_GROUPS as $group => $field) {
            $list = $services[$group] ?? null;
            if (!is_array($list)) {
                continue;
            }
            $table = [];
            foreach ($list as $svc) {
                if (!is_array($svc) || !isset($svc['price'])) {
                    continue;
                }
                $table[] = [
                    'display_name' => (string) ($svc['display_name'] ?? $svc['name'] ?? ''),
                    'credits' => self::fmtCost((float) $svc['price'] * $units[$group]),
                ];
            }
            usort($table, static fn(array $a, array $b): float => (float) $a['credits'] <=> (float) $b['credits']);
            if ($table !== []) {
                $rows[$group] = $table;
            }
        }
        if ($rows === []) {
            return;
        }

        $f3->set('examples', $movies);
        $f3->set('example_default', $default);
        $f3->set('example_units', $units);
        $f3->set('example_rows', $rows);
        $f3->set('examples_data', json_encode(
            ['default' => $default, 'movies' => $movies, 'services' => $services],
            JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT
        ));
    }

    public static function setTeaser(\Base $f3, array $services, string $group): void
    {
        $list = $services[$group] ?? null;
        if (!is_array($list) || $list === []) {
            return;
        }
        $movie = self::EXAMPLES[0];
        $units = $group === 'Transcription' ? $movie['runtime_min'] * 60 : $movie['characters'];
        $table = [];
        foreach ($list as $svc) {
            if (!is_array($svc) || !isset($svc['price'])) {
                continue;
            }
            $table[] = [
                'display_name' => (string) ($svc['display_name'] ?? $svc['name'] ?? ''),
                'credits' => self::fmtCost((float) $svc['price'] * $units),
            ];
        }
        usort($table, static fn(array $a, array $b): float => (float) $a['credits'] <=> (float) $b['credits']);
        $table = array_slice($table, 0, 3);
        if ($table === []) {
            return;
        }
        $f3->set('teaser_movie', ['title' => $movie['title'], 'year' => $movie['year']]);
        $f3->set('teaser_units', $units);
        $f3->set('teaser_rows', $table);
    }

    private static function posterUrl(int $featureId): string
    {
        $s = (string) $featureId;
        return 'https://s8.opensubtitles.com/features/' . substr($s, -1) . '/' . substr($s, -2, 1) . '/' . substr($s, -3, 1) . '/' . $s . '.jpg';
    }

    private static function fmtCost(float $credits): string
    {
        return (string) (int) ceil($credits);
    }
}
