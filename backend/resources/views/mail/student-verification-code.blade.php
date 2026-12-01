@extends('mail.layouts.edulink')

@section('title', 'Vérification de votre adresse universitaire')
@section('footer_note', 'Ne partagez jamais ce code avec une autre personne.')

@section('content')
    <h1 style="margin:0 0 12px;font-size:24px;line-height:1.3;color:#0A1C3A;font-weight:700;">
        Vérification de votre adresse e-mail
    </h1>

    <p style="margin:0 0 14px;font-size:15px;line-height:1.7;color:#42526B;">
        Bonjour {{ $recipientName ?: 'cher étudiant' }},
    </p>

    <p style="margin:0 0 22px;font-size:15px;line-height:1.7;color:#42526B;">
        Vous avez créé un compte étudiant sur <strong style="color:#0A1C3A;">EduLink</strong>.
        Pour activer votre accès, saisissez le code de vérification ci-dessous sur la page de vérification.
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
           style="margin:0 0 22px;background-color:#F4F8FD;border:1px solid #E3EBF5;border-radius:14px;">
        <tr>
            <td align="center" style="padding:24px 16px;">
                <p style="margin:0 0 8px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#0878F9;font-weight:700;">
                    Votre code de vérification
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
        Passé ce délai, demandez un nouveau code depuis la page de vérification.
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
           style="margin:0 0 20px;background-color:#FFF4F1;border:1px solid #FFD9D0;border-radius:12px;">
        <tr>
            <td style="padding:14px 16px;font-size:13px;line-height:1.7;color:#A8452F;">
                <strong>Attention :</strong> ne communiquez jamais ce code, même à une personne se présentant comme
                membre de l’administration EduLink. Aucun agent ne vous demandera votre code par téléphone.
            </td>
        </tr>
    </table>

    <p style="margin:0;font-size:13px;line-height:1.7;color:#7B8AA3;">
        Si vous n’êtes pas à l’origine de cette demande, ignorez simplement cet e-mail :
        aucun compte ne sera vérifié sans ce code.
    </p>
@endsection