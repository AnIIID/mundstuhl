# Lokale deutsche Übungssätze, je Stimme ein Durchgang mit variierendem Tempo.
$ErrorActionPreference = 'Stop'
$folder = Join-Path $PSScriptRoot '../../_tools/lauttraining'
New-Item -ItemType Directory -Force $folder | Out-Null
$subjects = 'Hanna','Peter','Miriam','Ben','Heiko','Pia','Barbara','Mona'
$verbs = 'holt','bringt','malt','prüft','hat','packt','baut','misst'
$objects = 'einen blauen Hut','mein gelbes Papier','zwei helle Becher','ein paar Murmeln','sieben bunte Lampen','einen hohen Turm','rote Blumen','ein braunes Paket'
$times = 'heute','am Montag','im April','jeden Herbst','im Büro','am Hafen','im Park','ab morgen'
$extra = @(
    'Ich hoffe du bleibst hier bis der Bus kommt',
    'Wie spät ist es jetzt und wo bist du',
    'Meine Familie wohnt in einem kleinen Dorf am Meer',
    'Wir haben ein schönes Bild im Museum gesehen',
    'Kannst du beim Aufräumen helfen oder bist du schon müde',
    'Sie nimmt den roten Ball und wirft ihn hoch',
    'In Hamburg gibt es viele Brücken und große Schiffe',
    'Die Kinder laufen barfuß über die Wiese',
    'Warum hast du die Lampe im Bad noch an',
    'Bitte gib mir einen Becher mit heißer Milch',
    'Nun holen wir die Post und lesen alle Briefe',
    'Herr Müller möchte ein Stück Apfelkuchen essen',
    'Vor dem Haus steht eine alte blaue Bank',
    'Der Baum hat im Herbst viele gelbe Blätter',
    'Später möchte ich mit dem Zug nach Berlin fahren',
    'Beim Essen sprechen alle über ihre Pläne',
    'Ob es wohl bald wieder regnet',
    'Habt ihr noch Zeit für ein kleines Spiel',
    'Heute bin ich aber wirklich sehr zufrieden',
    'Zum Beispiel hilft es wenn man Pausen macht',
    'Jeden Tag höre ich Musik beim Kochen',
    'Gleich geht es los und ich muss mich beeilen',
    'Wir bleiben noch eine Weile auf dem Balkon',
    'Bisher war alles ruhig und friedlich',
    'Manchmal braucht man einfach etwas Glück',
    'Der Hund schläft unter dem großen Tisch',
    'Jetzt fängt die Schule wieder an',
    'Am Abend gehen wir ins Kino',
    'Hast du schon einmal im Garten übernachtet',
    'Ich möchte mit dir über dieses Problem reden',
    'Die Leute warten auf den nächsten freien Platz',
    'Hinter dem Fenster sieht man eine kleine Katze'
)
$category = New-Object -ComObject SAPI.SpObjectTokenCategory
$category.SetId('HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Speech_OneCore\Voices',$false)
$n = 0
foreach ($voice in $category.EnumerateTokens()) {
    if ($voice.GetDescription() -notlike '*German*') { continue }
    $speaker = New-Object -ComObject SAPI.SpVoice
    $speaker.Voice = $voice
    foreach ($speed in -1,1) {
        foreach ($text in $extra) {
            $base = Join-Path $folder ('{0:d4}' -f $n)
            $speaker.Rate = $speed
            $stream = New-Object -ComObject SAPI.SpFileStream
            $stream.Open($base+'.wav',3,$false)
            try {
                $speaker.AudioOutputStream = $stream
                $null = $speaker.Speak($text+'.')
            } finally { $stream.Close() }
            Set-Content -LiteralPath ($base+'.txt') -Value ($text+'.') -Encoding utf8
            $n++
        }
    }
    for ($i=0; $i -lt 8; $i++) {
        for ($j=0; $j -lt 8; $j++) {
            $line = $subjects[$i]+' '+$verbs[$j]+' '+$times[($i+3*$j)%8]+' '+$objects[(3*$i+$j)%8]+'.'
            $base = Join-Path $folder ('{0:d4}' -f $n)
            $speaker.Rate = ($n+$i)%3-1
            $stream = New-Object -ComObject SAPI.SpFileStream
            $stream.Open($base+'.wav',3,$false)
            try {
                $speaker.AudioOutputStream = $stream
                $null = $speaker.Speak($line)
            } finally { $stream.Close() }
            Set-Content -LiteralPath ($base+'.txt') -Value $line -Encoding utf8
            $n++
        }
    }
}
Write-Output "$n Aufnahmen"
