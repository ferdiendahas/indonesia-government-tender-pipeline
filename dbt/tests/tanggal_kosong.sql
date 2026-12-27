-- Cuma peringatan: tanggal menangnya nggak masuk akal di sumber (tahun 0001 atau 2120).
{{ config(severity='warn') }}
select tender_id from {{ ref('fakta_tender') }} where tanggal_menang is null
