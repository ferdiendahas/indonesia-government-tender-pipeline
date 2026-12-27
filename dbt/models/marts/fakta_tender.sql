-- Satu baris = satu tender yang udah ada pemenangnya.
select
    t.tender_id,
    t.tanggal_menang,
    extract(year from t.tanggal_menang) as tahun,
    t.tanggal_tayang,
    {{ dbt.hash('t.jenis') }} as jenis_id,
    case when t.instansi is null then 'U' else {{ dbt.hash('t.instansi') }} end as instansi_id,
    k.pemenang_id,
    t.lpse_id,
    r.pagu,
    t.hps,
    t.nilai_kontrak,
    -- HPS dianggap salah ketik kalau kosong, di bawah nilai kontraknya, atau 100 kali lebih besar.
    -- Barisnya tetap disimpan, tapi nggak ikut hitungan selisih harga.
    coalesce(t.hps >= t.nilai_kontrak and t.hps < 100 * t.nilai_kontrak, false) as hps_wajar,
    case
        when t.hps >= t.nilai_kontrak and t.hps < 100 * t.nilai_kontrak
            then 100 * (1 - t.nilai_kontrak / t.hps)
    end as persen_di_bawah_hps
from {{ ref('stg_tender') }} as t
join {{ ref('kunci_pemenang') }} as k on k.pemenang = t.pemenang
left join {{ ref('stg_rencana') }} as r on r.rencana_id = t.ocid_rencana
