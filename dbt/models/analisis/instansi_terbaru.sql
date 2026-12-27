-- Tiap instansi dalam tiga tahun terakhir yang datanya lengkap.
select
    i.instansi_id,
    i.instansi,
    i.tingkat,
    count(*) as tender,
    sum(f.nilai_kontrak) as nilai,
    count(f.persen_di_bawah_hps) as tender_dihitung,
    100.0 * sum(case when f.persen_di_bawah_hps < 1 then 1 else 0 end) / nullif(count(f.persen_di_bawah_hps), 0) as persen_nyaris_mentok,
    100 * (1 - sum(case when f.hps_wajar then f.nilai_kontrak end) / nullif(sum(case when f.hps_wajar then f.hps end), 0)) as persen_hemat
from {{ ref('fakta_tender') }} as f
join {{ ref('dim_instansi') }} as i on i.instansi_id = f.instansi_id
where f.tahun between {{ var('tahun_akhir') }} - 2 and {{ var('tahun_akhir') }}
    and i.tingkat not in ('Nggak tercatat', 'Gabungan')
group by i.instansi_id, i.instansi, i.tingkat
