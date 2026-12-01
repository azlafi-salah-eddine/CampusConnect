<!doctype html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>@yield('title', 'EduLink')</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F8FD;font-family:'Segoe UI',Arial,Helvetica,sans-serif;color:#0A1C3A;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F4F8FD;">
        <tr>
            <td align="center" style="padding:28px 12px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background-color:#FFFFFF;border:1px solid #E3EBF5;border-radius:16px;overflow:hidden;">
                    <tr>
                        <td style="padding:22px 28px 18px;border-bottom:1px solid #E3EBF5;">
                            <img src="{{ url('/images/edulink-logo.png') }}" alt="EduLink" width="142" style="display:block;width:142px;height:auto;border:0;outline:none;text-decoration:none;">
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:0;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                                <tr>
                                    <td width="34%" height="4" style="background-color:#0A1C3A;font-size:0;line-height:0;">&nbsp;</td>
                                    <td width="33%" height="4" style="background-color:#0878F9;font-size:0;line-height:0;">&nbsp;</td>
                                    <td width="33%" height="4" style="background-color:#00DCE8;font-size:0;line-height:0;">&nbsp;</td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:30px 28px 8px;">
                            @yield('content')
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:18px 28px 26px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #E3EBF5;">
                                <tr>
                                    <td style="padding-top:16px;font-size:12px;line-height:1.6;color:#7B8AA3;">
                                        EduLink — Plateforme universitaire<br>
                                        Cet e-mail est envoyé automatiquement. Merci de ne pas y répondre.<br>
                                        <span style="color:#0A1C3A;font-weight:600;">@yield('footer_note', 'Sécurisez votre compte et ne partagez jamais vos codes.')</span>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                </table>
                <p style="margin:16px 0 0;font-size:11px;line-height:1.6;color:#8B9AB0;">© {{ date('Y') }} EduLink · La vie universitaire, simplement connectée.</p>
            </td>
        </tr>
    </table>
</body>
</html>
