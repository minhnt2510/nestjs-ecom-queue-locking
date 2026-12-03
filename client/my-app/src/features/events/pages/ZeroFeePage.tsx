import { Link } from "react-router-dom";
import { Truck, Copy, CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { tr } from '@/lib/i18n';

export function ZeroFeePage() {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const copyCode = (code: string, index: number) => {
    navigator.clipboard.writeText(code);
    setCopiedIndex(index);
    toast.success(tr('events.da_sao_chep_ma_voucher'));
    setTimeout(() => setCopiedIndex(null), 3000);
  };

  const vouchers = [
    { code: "FREESHIP15K", title: "Freeship 15K", desc: tr('events.don_toi_thieu_50k'), remaining: tr('events.sap_het') },
    { code: "FREESHIP30K", title: "Freeship 30K", desc: tr('events.don_toi_thieu_150k'), remaining: tr('events.con_nhieu') },
    { code: "FREESHIP50K", title: "Freeship 50K", desc: tr('events.don_toi_thieu_300k'), remaining: tr('events.con_lai_24') },
  ];

  return (
    <div className="min-h-screen bg-paper-emit pb-12">
      <div className="bg-[#00bfa5] text-white overflow-hidden relative">
        <div className="absolute top-0 right-0 -mt-20 -mr-20 text-white/10">
          <Truck size={400} />
        </div>
        <div className="max-w-4xl mx-auto px-4 py-20 relative z-10 text-center">
          <div className="inline-flex items-center gap-2 bg-white/20 backdrop-blur-sm px-4 py-1.5 rounded-full text-sm font-semibold uppercase tracking-wider mb-6">
            <Truck size={16} />
            {tr('events.mien_phi_van_chuyen')}
          </div>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mb-6 drop-shadow-sm">
            {tr('events.sieu_hoi_freeship_0d')}
          </h1>
          <p className="text-lg md:text-xl opacity-90 max-w-2xl mx-auto drop-shadow-sm">
            {tr('events.mua_sam_tha_ga_khong_lo')}
          </p>
        </div>
      </div>


      <div className="max-w-4xl mx-auto px-4 mt-12">
        <h2 className="text-2xl font-bold text-ink mb-6 flex items-center gap-2">
          <Truck className="text-[#00bfa5]" />
          {tr('events.lay_ma_ngay')}
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {vouchers.map((v, i) => (
            <div key={i} className="flex bg-white rounded-xl shadow-sm border border-line overflow-hidden">
              <div className="bg-[#00bfa5] w-28 flex flex-col items-center justify-center text-white border-r border-dashed border-white p-4 relative">
                <Truck className="w-8 h-8 mb-2 opacity-80" />
                <span className="text-center font-bold text-sm">FREE<br/>SHIP</span>
                <div className="absolute top-0 right-0 -mt-2 -mr-2 w-4 h-4 rounded-full bg-white"></div>
                <div className="absolute bottom-0 right-0 -mb-2 -mr-2 w-4 h-4 rounded-full bg-white"></div>
              </div>
              <div className="flex-1 p-4 flex flex-col justify-between">
                <div>
                  <h3 className="font-bold text-lg text-ink mb-1">{v.title}</h3>
                  <p className="text-sm text-ink-soft">{v.desc}</p>
                </div>
                <div className="flex items-center justify-between mt-4">
                  <div className="flex flex-col">
                    <span className="text-xs font-mono bg-paper-emit px-2 py-1 rounded text-ink font-semibold inline-block mb-1">
                      {v.code}
                    </span>
                    <span className="text-[10px] text-error font-medium">{v.remaining}</span>
                  </div>
                  <button 
                    onClick={() => copyCode(v.code, i)}
                    className={`btn ${copiedIndex === i ? 'btn--primary bg-success border-success hover:bg-success' : 'btn--outline'} btn--sm`}
                  >
                    <span className="btn-label flex items-center gap-1.5">
                      {copiedIndex === i ? (
                        <><CheckCircle2 size={14} /> {tr('events.da_luu_2')}</>
                      ) : (
                        <><Copy size={14} /> {tr('events.luu_ma_2')}</>
                      )}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-12 text-center">
          <h3 className="text-xl font-bold text-ink mb-4">{tr('events.cach_ap_dung_ma')}</h3>
          <div className="flex flex-col md:flex-row justify-center gap-8 max-w-3xl mx-auto">
            <div className="flex-1 flex flex-col items-center">
              <div className="w-12 h-12 bg-[#00bfa5]/10 text-[#00bfa5] rounded-full flex items-center justify-center font-bold text-xl mb-3">1</div>
              <p className="text-sm text-ink-soft font-medium">{tr('events.luu_ma_freeship')}</p>
            </div>
            <div className="hidden md:flex items-center text-line">➜</div>
            <div className="flex-1 flex flex-col items-center">
              <div className="w-12 h-12 bg-[#00bfa5]/10 text-[#00bfa5] rounded-full flex items-center justify-center font-bold text-xl mb-3">2</div>
              <p className="text-sm text-ink-soft font-medium">{tr('events.them_san_pham_vao_gio')}</p>
            </div>
            <div className="hidden md:flex items-center text-line">➜</div>
            <div className="flex-1 flex flex-col items-center">
              <div className="w-12 h-12 bg-[#00bfa5]/10 text-[#00bfa5] rounded-full flex items-center justify-center font-bold text-xl mb-3">3</div>
              <p className="text-sm text-ink-soft font-medium">{tr('events.nhap_ma_o_trang_thanh_toan')}</p>
            </div>
          </div>
          <Link to="/store" className="btn btn--primary btn--lg mt-8 inline-flex items-center bg-[#00bfa5] border-[#00bfa5] hover:bg-[#009b86] hover:border-[#009b86]" style={{backgroundColor: '#00bfa5', color: '#fff'}}>
            <span className="btn-label">{tr('events.mua_sam_ngay')}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}