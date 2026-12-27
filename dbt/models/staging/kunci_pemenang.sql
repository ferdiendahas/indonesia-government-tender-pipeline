-- Kamus nama pemenang ke kodenya. "PT. Maju Jaya" dan "pt maju jaya" jadi satu perusahaan.
--
-- Tabel ini masih nyimpen nama asli, jadi cuma dipakai di dalam pipeline. Yang boleh dibuka orang
-- lain itu dim_pemenang: di sana nama yang mungkin nama orang udah disamarin.
with nama as (
    select distinct pemenang from {{ ref('stg_tender') }}
),

ditandai as (
    select
        pemenang,
        -- UD, PD, dan FA cuma dihitung kalau di depan. Di belakang bisa jadi gelar, misalnya "BUDI S PD".
        {{ cocok('pemenang', '(^| )(PT|CV|KSO|TBK|PERSERO|PERUM|PERUMDA|KOPERASI|KAP|KJPP|LTD|INC|CORPORATION|UNIVERSITAS|YAYASAN|LEMBAGA)( |$)') }}
            or {{ cocok('pemenang', '^(UD|PD|FA) ') }}
            as badan_usaha
    from nama
)

select
    pemenang,
    badan_usaha,
    case
        when badan_usaha then {{ dbt.concat(["'B'", dbt.hash('pemenang')]) }}
        -- Cuma nomor urut. Kalau di-hash, orang bisa nebak namanya dengan nge-hash daftar nama.
        else {{ dbt.concat(["'S'", "cast(row_number() over (partition by badan_usaha order by pemenang) as " ~ dbt.type_string() ~ ")"]) }}
    end as pemenang_id
from ditandai
