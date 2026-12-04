<?php

namespace App\Support;

/**
 * Config-driven vocabulary for the one-tap quick replies in the trip chat (Taglish, polite "po" form).
 * The browser sends only the KEY; the server looks up the text, so the wording lives in one place.
 */
class TripChatPhrases
{
    public const PASSENGER = [
        'here' => 'Nandito na po ako.',
        'wait' => 'Saglit lang po.',
        'where' => 'Nasaan ka na po?',
        'thanks' => 'Sige po, salamat!',
    ];

    public const RIDER = [
        'otw' => 'Papunta na po ako.',
        'two_min' => '2 minuto na lang po.',
        'arrived' => 'Nandito na po ako sa pickup.',
        'where' => 'Nasaan po kayo?',
    ];

    /** @return array<string, string> key => text */
    public static function for(string $role): array
    {
        return $role === 'rider' ? self::RIDER : self::PASSENGER;
    }

    /** @return list<array{key: string, text: string}> */
    public static function list(string $role): array
    {
        $out = [];
        foreach (self::for($role) as $key => $text) {
            $out[] = ['key' => $key, 'text' => $text];
        }

        return $out;
    }
}
