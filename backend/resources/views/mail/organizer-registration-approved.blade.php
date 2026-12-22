@extends('mail.layouts.edulink')

@section('title', 'Votre compte organisateur est activé')
@section('footer_note', 'Accédez à votre espace avec l’adresse et le mot de passe choisis lors de votre inscription.')

@section('content')
    <h1 style="margin:0 0 12px;font-size:24px;line-height:1.3;color:#0A1C3A;font-weight:700;">
        Votre compte organisateur est activé
    </h1>

    <p style="margin:0 0 14px;font-size:15px;line-height:1.7;color:#42526B;">
        Bonjour {{ $recipientName ?: 'cher organisateur' }},
    </p>

    <p style="margin:0 0 22px;font-size:15px;line-height:1.7;color:#42526B;">
        Bonne nouvelle : l’administration EduLink a accepté votre demande d’inscription.
        Votre compte organisateur est désormais actif et vous pouvez accéder à votre espace.
    </p>

    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px;">
        <tr>
            <td align="center" style="border-radius:10px;background-color:#0878F9;">
                <a href="{{ $loginUrl }}"
                   style="display:inline-block;padding:14px 26px;font-size:15px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:10px;">
                    Me connecter
                </a>
            </td>
        </tr>
    </table>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
           style="margin:0 0 20px;background-color:#E8FBFD;border:1px solid #BDF3F7;border-radius:12px;">
        <tr>
            <td style="padding:14px 16px;font-size:13px;line-height:1.7;color:#0A5C66;">
                Utilisez l’adresse e-mail et le mot de passe définis lors de votre inscription.
                Si vous avez oublié votre mot de passe, utilisez la page « Mot de passe oublié ».
            </td>
        </tr>
    </table>

    <p style="margin:0;font-size:13px;line-height:1.7;color:#7B8AA3;">
        Bienvenue dans la communauté EduLink.
    </p>
@endsection
