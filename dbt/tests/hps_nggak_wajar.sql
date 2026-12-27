-- Cuma peringatan: HPS kosong, di bawah nilai kontrak, atau 100 kali lebih besar. Kemungkinan salah ketik.
{{ config(severity='warn') }}
select tender_id, hps, nilai_kontrak from {{ ref('fakta_tender') }} where not hps_wajar
