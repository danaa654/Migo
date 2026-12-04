<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Headers for the public tracking pages: keep the link out of search engines, never cache it, and never leak the
 * secret token to other sites through the Referer header. The policy is "strict-origin" (site address only, never the
 * path with the token): fully removing the Referer makes the OpenStreetMap tile servers answer "403 Access blocked".
 */
class NoIndexTracking
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        $response->headers->set('X-Robots-Tag', 'noindex, nofollow, noarchive');
        $response->headers->set('Referrer-Policy', 'strict-origin');
        $response->headers->set('Cache-Control', 'no-store, private');

        return $response;
    }
}
