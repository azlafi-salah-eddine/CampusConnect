@extends('mail.layouts.edulink')

@section('title', 'Nouvelle demande d’inscription organisateur')
@section('footer_note', 'Cette demande doit être examinée depuis l’espace administrateur.')

@section('content')
    <h1 style="margin:0 0 12px;font-size:24px;line-height:1.3;color:#0A1C3A;font-weight:700;">
        Nouvelle demande d’inscription organisateur
    </h1>

    <p style="margin:0 0 18px;font-size:15px;line-height:1.7;color:#42526B;">
        Bonjour,
    </p>

    <p style="margin:0 0 20px;font-size:15px;line-height:1.7;color:#42526B;">
        Une personne a vérifié son adresse e-mail et souhaite obtenir un accès organisateur sur
        <strong style="color:#0A1C3A;">EduLink</strong>. Aucun compte n’est actif tant que vous n’avez pas accepté la demande.
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
           style="margin:0 0 22px;background-color:#F4F8FD;border:1px solid #E3EBF5;border-radius:14px;">
        <tr>
            <td style="padding:18px 20px;font-size:14px;line-height:1.8;color:#42526B;">
                <strong style="color:#0A1C3A;">Demandeur :</strong> {{ $applicantName }}<br>
                <strong style="color:#0A1C3A;">E-mail :</strong> {{ $applicantEmail }}<br>
                <strong style="color:#0A1C3A;">Fonction :</strong> {{ $fonction ?: 'Non renseignée' }}<br>
                <strong style="color:#0A1C3A;">Organisme :</strong> {{ $organisme ?: 'Non renseigné' }}
            </td>
        </tr>
    </table>

    @if ($reviewUrl)
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px;">
            <tr>
                <td align="center" style="border-radius:10px;background-color:#0878F9;">
                    <a href="{{ $reviewUrl }}"
                       style="display:inline-block;padding:14px 26px;font-size:15px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:10px;">
                        Examiner la demande
                    </a>
                </td>
            </tr>
        </table>
        <p style="margin:0 0 16px;font-size:13px;line-height:1.7;color:#7B8AA3;">
            Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :<br>
            <span style="word-break:break-all;color:#0878F9;">{{ $reviewUrl }}</span>
        </p>
    @endif

    <p style="margin:0;font-size:13px;line-height:1.7;color:#7B8AA3;">
        Depuis l’espace administrateur, vous pouvez accepter la demande (le compte organisateur est alors créé)
        ou la refuser (le demandeur en est informé par e-mail).
    </p>
@endsection
