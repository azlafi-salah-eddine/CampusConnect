@extends('mail.layouts.edulink')

@section('title', 'Réinitialisation de votre mot de passe EduLink')
@section('footer_note', 'Un code de réinitialisation ne doit jamais être partagé.')

@section('content')
    <h1 style="margin:0 0 12px;font-size:24px;line-height:1.3;color:#0A1C3A;font-weight:700;">
        Réinitialisation de votre mot de passe
    </h1>

    <p style="margin:0 0 14px;font-size:15px;line-height:1.7;color:#42526B;">
        Bonjour {{ $recipientName ?: 'cher étudiant' }},
    </p>

    <p style="margin:0 0 22px;font-size:15px;line-height:1.7;color:#42526B;">
        Nous avons reçu une demande de réinitialisation du mot de passe de votre compte étudiant EduLink.
        Saisissez le code ci-dessous pour poursuivre la procédure.
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
           style="margin:0 0 22px;background-color:#F4F8FD;border:1px solid #E3EBF5;border-radius:14px;">
        <tr>
            <td align="center" style="padding:24px 16px;">
                <p style="margin:0 0 8px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#0878F9;font-weight:700;">
                    Code de récupération
                </p>
                <p style="margin:0;font-size:36px;line-height:1.2;letter-spacing:10px;font-weight:700;color:#0A1C3A;font-family:Consolas,'Courier New',monospace;">
                    {{ $code }}
                </p>
                <p style="margin:10px 0 0;font-size:12px;color:#7B8AA3;">
                    Code à 6 chiffres · usage unique
                </p>
            </td>
        </tr>
    </table>

    <p style="margin:0 0 18px;font-size:14px;line-height:1.7;color:#42526B;">
        <strong style="color:#FF7657;">Ce code expire dans 5 minutes.</strong>
        Il ne peut être utilisé qu’une seule fois. Après vérification, vous disposerez de 15 minutes
        pour définir un nouveau mot de passe.
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
           style="margin:0 0 20px;background-color:#FFF4F1;border:1px solid #FFD9D0;border-radius:12px;">
        <tr>
            <td style="padding:14px 16px;font-size:13px;line-height:1.7;color:#A8452F;">
                <strong>Sécurité :</strong> si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail.
                Votre mot de passe actuel reste inchangé et aucune action ne sera effectuée sans ce code.
            </td>
        </tr>
    </table>

    <p style="margin:0;font-size:13px;line-height:1.7;color:#7B8AA3;">
        Pour votre sécurité, ne transférez pas cet e-mail et ne partagez jamais votre code de vérification.
    </p>
@endsection
