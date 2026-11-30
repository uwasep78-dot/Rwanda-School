package rw.internconnect.application;
import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;
@Document("applications")
@CompoundIndex(name="student_internship_unique",def="{ 'studentEmail': 1, 'internshipId': 1 }",unique=true)
public class InternshipApplication {
    @Id private String id;
    private String studentEmail;
    private String internshipId;
    private String status="SUBMITTED";
    private Instant appliedAt=Instant.now();
    public String getId(){return id;} public void setId(String v){id=v;}
    public String getStudentEmail(){return studentEmail;} public void setStudentEmail(String v){studentEmail=v;}
    public String getInternshipId(){return internshipId;} public void setInternshipId(String v){internshipId=v;}
    public String getStatus(){return status;} public void setStatus(String v){status=v;}
    public Instant getAppliedAt(){return appliedAt;}
}
