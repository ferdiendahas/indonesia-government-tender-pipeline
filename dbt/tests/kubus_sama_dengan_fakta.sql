-- Kalau semua isi kubus dijumlah, hasilnya harus balik ke angka di fakta_tender, tahun per tahun.
with kubus as (
    select
        tahun,
        sum(tender) as tender,
        sum(nilai) as nilai,
        sum(nyaris_mentok + jarak_1_5 + jarak_5_10 + jarak_10_20 + jarak_20_lebih) as dihitung
    from {{ ref('kubus_bulanan') }}
    group by tahun
),
fakta as (
    select tahun, count(*) as tender, sum(nilai_kontrak) as nilai, count(persen_di_bawah_hps) as dihitung
    from {{ ref('fakta_tender') }}
    where tahun between {{ var('tahun_awal') }} and {{ var('tahun_akhir') }}
    group by tahun
)
select f.tahun
from fakta as f
left join kubus as k on k.tahun = f.tahun
where k.tahun is null or k.tender <> f.tender or k.nilai <> f.nilai or k.dihitung <> f.dihitung
