<?php

namespace Controllers;

class Redirect
{
	public function proxyDownload(\Base $f3): void
	{
		$id = $f3->get('PARAMS.id');
		if (!preg_match('/^\d+$/', $id)) {
			$f3->error(404);
			return;
		}
		$f3->reroute('https://ai.opensubtitles.org/proxy/download/' . $id, true);
	}
}
