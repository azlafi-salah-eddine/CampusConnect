@extends('mail.layouts.edulink')

@section('title', 'Votre demande d’inscription organisateur')
@section('footer_note', 'Aucun compte organisateur n’a été créé pour cette demande.')

@section('content')
    <h1 style="margin:0 0 12px;font-size:24px;line-height:1.3;color:#0A1C3A;font-weight:700;">
        Votre demande d’inscription organisateur
    </h1>

    <p style="margin:0 0 14px;font-size:15px;line-height:1.7;color:#42526B;">
        Bonjour {{ $recipientName ?: 'cher demandeur' }},
    </p>

    <p style="margin:0 0 20px;font-size:15px;line-height:1.7;color:#42526B;">
        Après examen de votre demande, l’administration EduLink n’a pas retenu votre inscription
        en tant qu’organisateur. Aucun compte organisateur n’a été créé et l’accès à l’espace
        organisateur reste désactivé.
    </p>

    @if ($reason)
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
               style="margin:0 0 20px;background-color:#FFF4F1;border:1px solid #FFD9D0;border-radius:12px;">
            <tr>
                <td style="padding:14px 16px;font-size:13px;line-height:1.7;color:#A8452F;">
                    <strong>Motif communiqué :</strong> {{ $reason }}
                </td>
            </tr>
        </table>
    @endif

    <p style="margin:0;font-size:13px;line-height:1.7;color:#7B8AA3;">
        Si vous pensez qu’il s’agit d’une erreur, vous pouvez contacter l’administration de votre université.
    </p>
@endsection
