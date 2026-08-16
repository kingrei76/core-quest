import styles from './SabbathBanner.module.css'

// Shown only on Sundays. The app models the Sabbath instead of nagging about
// it: a quiet marker that today the board leads with faith and family.
export default function SabbathBanner() {
  return (
    <div className={styles.banner}>
      <span className={styles.dove}>🕊️</span>
      <div>
        <p className={styles.title}>The Sabbath</p>
        <p className={styles.line}>A day apart. Faith and family first — the rest will keep.</p>
      </div>
    </div>
  )
}
