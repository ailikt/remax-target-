/**
 * Marka ve fotoğraf varlıkları.
 *
 * Resmî RE/MAX Target logosu bu depoda bulunmadığından logo yuvası boş bırakılır.
 * Orijinal logo dosyasını public/brand/ klasörüne koyup aşağıdaki `logo` alanına
 * dosya adını yazın (ör. "brand/remax-target-logo.png", şeffaf PNG veya SVG önerilir).
 * Logo asla yeniden çizilmez veya taklit edilmez; yalnızca verilen dosya gösterilir.
 *
 * Gerçek ofis / ekip / eğitim fotoğrafları eklendiğinde ilgili sahneler illüstrasyon
 * yerine bu fotoğrafları sinematik Ken Burns + parallax hareketiyle kullanır.
 */
export type Photo = {
  /** public/ altındaki yol */
  src: string;
  /** 9:16 kadrajda odak noktası (yüzde). Yatay fotoğrafların hangi kısmının görüneceğini belirler. */
  focusX?: number;
  focusY?: number;
  /** Görüntüyü aşağı kaydırma (px) — üstteki yazıların yüzleri kapatmaması için */
  shiftY?: number;
  /** Ken Burns kaydırma yönü: 1 sağa, -1 sola */
  pan?: number;
  /** Kaynak / lisans bilgisi (README'de listelenir) */
  credit?: string;
};

export const ASSETS: {
  logo: string | null;
  /** Logo dosyasının en-boy oranı (genişlik / yükseklik) */
  logoAspect: number;
  photos: {
    /** Sahne 4: ofis / eğitim / mentorluk ortamı (boşsa illüstrasyon kullanılır) */
    office: Photo[];
    /** Sahne 5: yaşam alanları, müşteri görüşmesi, ekip (boşsa İzmir illüstrasyonu kullanılır) */
    team: Photo[];
  };
} = {
  logo: "brand/remax-target-logo.png",
  logoAspect: 666 / 715,
  // Temsilî stok fotoğraflar (Unsplash Lisansı — ticari kullanım serbest, atıf zorunlu değil).
  // Gerçek RE/MAX Target ofis fotoğrafları geldiğinde bunlarla değiştirin.
  photos: {
    office: [
      { src: "photos/office-egitim.jpg", focusX: 0, pan: 1, credit: "https://images.unsplash.com/photo-1542744173-8e7e53415bb0" },
      { src: "photos/office-mentorluk.jpg", focusX: 62, pan: -1, credit: "https://images.unsplash.com/photo-1552664730-d307ca884978" },
    ],
    team: [
      { src: "photos/yasam-alani.jpg", shiftY: 300, focusX: 40, pan: 1, credit: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c" },
      { src: "photos/musteri-gorusmesi.jpg", shiftY: 300, focusX: 60, pan: -1, credit: "https://images.unsplash.com/photo-1600880292203-757bb62b4baf" },
    ],
  },
};
