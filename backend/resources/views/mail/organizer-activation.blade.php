@extends('mail.layouts.edulink')

@section('title', 'Activez votre compte organisateur EduLink')
@section('footer_note', 'Ce lien d’activation est personnel et à usage unique.')

@section('content')
    <h1 style="margin:0 0 12px;font-size:24px;line-height:1.3;color:#0A1C3A;font-weight:700;">
        Activation de votre compte organisateur
    </h1>

    <p style="margin:0 0 14px;font-size:15px;line-height:1.7;color:#42526B;">
        Bonjour {{ $recipientName ?: 'cher organisateur' }},
    </p>

    <p style="margin:0 0 22px;font-size:15px;line-height:1.7;color:#42526B;">
        Un administrateur EduLink a créé un compte organisateur pour votre adresse e-mail.
        Cliquez sur le bouton ci-dessous pour définir votre mot de passe et activer votre accès.
    </p>

    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px;">
        <tr>
            <td align="center" style="border-radius:10px;background-color:#0878F9;">
                <a href="{{ $activationUrl }}"
                   style="display:inline-block;padding:14px 26px;font-size:15px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:10px;">
                    Activer mon compte organisateur
                </a>
            </td>
        </tr>
    </table>

    <p style="margin:0 0 16px;font-size:13px;line-height:1.7;color:#7B8AA3;">
        Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :<br>
        <span style="word-break:break-all;color:#0878F9;">{{ $activationUrl }}</span>
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
           style="margin:0 0 20px;background-color:#E8FBFD;border:1px solid #BDF3F7;border-radius:12px;">
        <tr>
            <td style="padding:14px 16px;font-size:13px;line-height:1.7;color:#0A5C66;">
                Ce lien est valable <strong>{{ $expiresInHours }} heures</strong> et ne peut être utilisé qu’une seule fois.
                Passé ce délai, demandez à un administrateur de renvoyer l’activation.
            </td>
        </tr>
    </table>

    <p style="margin:0;font-size:13px;line-height:1.7;color:#7B8AA3;">
        Si vous ne reconnaissez pas cette demande, contactez l’administration de votre université.
    </p>
@endsection
