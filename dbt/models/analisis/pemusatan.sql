-- Seberapa besar bagian yang didapat pemenang teratas, per tahun.
with per_pemenang as (
    select
        tahun,
        pemenang_id,
        sum(nilai_kontrak) as nilai,
        count(*) as tender
    from {{ ref('fakta_tender') }}
    where tahun between {{ var('tahun_awal') }} and {{ var('tahun_akhir') }}
    group by tahun, pemenang_id
),

urut as (
    select
        *,
        row_number() over (partition by tahun order by nilai desc, pemenang_id) as posisi,
        count(*) over (partition by tahun) as jumlah_pemenang
    from per_pemenang
)

select
    tahun,
    max(jumlah_pemenang) as pemenang,
    sum(nilai) as nilai,
    100 * sum(case when posisi <= 0.01 * jumlah_pemenang then nilai else 0 end) / sum(nilai) as persen_1_teratas,
    100 * sum(case when posisi <= 0.10 * jumlah_pemenang then nilai else 0 end) / sum(nilai) as persen_10_teratas,
    100.0 * sum(case when tender = 1 then 1 else 0 end) / count(*) as persen_menang_sekali
from urut
group by tahun
