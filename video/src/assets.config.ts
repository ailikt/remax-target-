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
export const ASSETS: {
  logo: string | null;
  /** Logo dosyasının en-boy oranı (genişlik / yükseklik) */
  logoAspect: number;
  photos: {
    /** Sahne 4: ofis / eğitim ortamı */
    office: string | null;
    /** Sahne 5: danışmanlar, müşteri görüşmesi, ekip */
    team: string[];
  };
} = {
  logo: null,
  logoAspect: 2.4,
  photos: {
    office: null,
    team: [],
  },
};
